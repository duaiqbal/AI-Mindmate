"""S3 recurrence insights: does a difficult feeling recur on topic days?

For a topic c and a difficult emotion e the evidence days are split into
topic-days T and non-topic days N. Beta posteriors for the emotion rate on
each side are compared with a seeded Monte Carlo (Pi = P(theta_t > theta_i)).
An insight surfaces only when every policy gate passes, with both the
uniform and the Jeffreys prior when the policy requires robustness.

The insight is a hedged question. It says two things came up together and
never asserts a cause. Missing policy -> no insights (fails safe).

``score_candidates`` scores every (topic, emotion) pair of one history and
``select_insights`` applies the Pi gates, corrections, ordering and cap.
``detect_pattern_insights`` is the two in sequence.
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date
from functools import cached_property

from app.longitudinal.patterns import DIFFICULT, build_question
from app.longitudinal.stats import beta_posterior, prob_greater
from app.reasoning.evidence import EvidenceItem, TopicCues, emotion_days, topic_days
from app.reasoning.policy import PatternPolicy

MAX_INSIGHTS = 2
MAX_EVIDENCE_IDS = 5
_DEFAULT_CLARIFY = 0.55


@dataclass(frozen=True)
class PatternInsight:
    key: str  # "<topic>:<emotion>"
    topic: str
    emotion: str
    pi_primary: float
    pi_jeffreys: float
    n: int  # topic-days
    k: int  # topic-days that are emotion days
    n_i: int  # non-topic days
    k_i: int  # non-topic days that are emotion days
    evidence_ids: list[str] = field(default_factory=list)
    question: str = ""
    policy_version: str = ""


@dataclass(frozen=True)
class ScoredCandidate:
    """One (topic, difficult emotion) pair scored on one history.

    ``pi_primary`` and ``pi_jeffreys`` are computed with ``policy`` on first
    access and then cached, so a caller pays only for the Monte Carlo runs it
    reads and never repeats one.
    """

    key: str  # "<topic>:<emotion>"
    topic: str
    emotion: str
    n: int  # topic-days
    k: int  # topic-days that are emotion days
    n_i: int  # non-topic days
    k_i: int  # non-topic days that are emotion days
    span_days: int  # first to last topic-day
    non_pi_gates_pass: bool  # min topic-days, min span, min non-topic days
    evidence_ids: tuple[str, ...]  # up to 5 most recent topic-and-emotion items
    question: str
    policy: PatternPolicy = field(repr=False, compare=False)

    @cached_property
    def pi_primary(self) -> float:
        return _pi(self.k, self.n, self.k_i, self.n_i, self.policy.priors.primary, self.policy)

    @cached_property
    def pi_jeffreys(self) -> float:
        return _pi(self.k, self.n, self.k_i, self.n_i, self.policy.priors.jeffreys, self.policy)


def _clarify(thresholds: Mapping[str, float]) -> float:
    for name in ("clarify", "threshold.clarify"):
        if name in thresholds:
            return float(thresholds[name])
    return _DEFAULT_CLARIFY


def _span_days(days: Collection[date]) -> int:
    return (max(days) - min(days)).days if days else 0


def _pi(k: int, n: int, k_i: int, n_i: int, a: float, policy: PatternPolicy) -> float:
    return prob_greater(
        beta_posterior(k, n, a),
        beta_posterior(k_i, n_i, a),
        samples=policy.mc_samples,
        seed=policy.seed,
    )


def score_candidates(
    items: Iterable[EvidenceItem],
    *,
    policy: PatternPolicy,
    thresholds: Mapping[str, float],
    topics: TopicCues,
) -> list[ScoredCandidate]:
    """Every (topic, difficult emotion) pair of one history, in topic then emotion order.

    Counts, span, evidence ids and the hedged question are computed here; the
    Pi values are computed lazily (see ``ScoredCandidate``). No gate is applied.
    """
    evidence = list(items)
    min_conf = _clarify(thresholds)
    all_days = {i.day for i in evidence}
    e_days_by = {e: emotion_days(evidence, e, min_conf) for e in DIFFICULT}
    out: list[ScoredCandidate] = []

    for topic in topics.topic_keys:
        t_days = topic_days(evidence, topic)
        non_topic = all_days - t_days
        n, n_i, span = len(t_days), len(non_topic), _span_days(t_days)
        gates = (
            n >= policy.min_topic_days
            and span >= policy.min_span_days
            and n_i >= policy.min_non_topic_days
        )
        for emotion in DIFFICULT:
            e_days = e_days_by[emotion]
            both = t_days & e_days
            hits = sorted(
                (i for i in evidence if i.day in both),
                key=lambda i: (i.day, i.message_id),
            )
            recent = hits[-MAX_EVIDENCE_IDS:]
            language = recent[-1].language if recent else "en"
            label = topics.labels.get(topic, {}).get(
                language if language in ("en", "roman_ur") else "en", topic
            )
            out.append(
                ScoredCandidate(
                    key=f"{topic}:{emotion}",
                    topic=topic,
                    emotion=emotion,
                    n=n,
                    k=len(both),
                    n_i=n_i,
                    k_i=len(non_topic & e_days),
                    span_days=span,
                    non_pi_gates_pass=gates,
                    evidence_ids=tuple(i.id or i.message_id for i in recent),
                    question=build_question(label, emotion, language),
                    policy=policy,
                )
            )
    return out


def select_insights(
    candidates: Iterable[ScoredCandidate],
    *,
    rejected_keys: Collection[str] = frozenset(),
    pi_0: float | None = None,
) -> list[PatternInsight]:
    """Apply the Pi gates, corrections, ordering and the cap to scored candidates.

    Each candidate is judged by the policy it was scored with. ``pi_0``, when
    given, replaces that policy's ``pi_0`` (used by the sensitivity grid of the
    synthetic evaluation); every other policy value stays as scored.
    """
    found: list[PatternInsight] = []
    for c in candidates:
        if not c.non_pi_gates_pass or c.key in rejected_keys:
            continue
        threshold = c.policy.pi_0 if pi_0 is None else pi_0
        if c.pi_primary < threshold:
            continue
        if c.policy.require_prior_robust and c.pi_jeffreys < threshold:
            continue
        found.append(
            PatternInsight(
                key=c.key,
                topic=c.topic,
                emotion=c.emotion,
                pi_primary=c.pi_primary,
                pi_jeffreys=c.pi_jeffreys,
                n=c.n,
                k=c.k,
                n_i=c.n_i,
                k_i=c.k_i,
                evidence_ids=list(c.evidence_ids),
                question=c.question,
                policy_version=c.policy.version,
            )
        )

    found.sort(key=lambda ins: (-ins.pi_primary, ins.key))
    return found[:MAX_INSIGHTS]


def detect_pattern_insights(
    items: Iterable[EvidenceItem],
    *,
    policy: PatternPolicy | None,
    thresholds: Mapping[str, float],
    rejected_keys: Collection[str] = frozenset(),
    topics: TopicCues,
) -> list[PatternInsight]:
    """Return at most two hedged recurrence insights that pass the policy."""
    if policy is None:
        return []
    evidence = list(items)
    if not evidence:
        return []
    candidates = score_candidates(
        evidence, policy=policy, thresholds=thresholds, topics=topics
    )
    return select_insights(candidates, rejected_keys=rejected_keys)
