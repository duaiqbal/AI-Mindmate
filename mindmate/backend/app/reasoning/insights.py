"""S3 recurrence insights: does a difficult feeling recur with a topic?

For a topic c and a difficult emotion e, the policy's counting unit sets what
is compared (decision 0006):

* ``unit: message``: the emotion rate among the user's messages that contain c
  (theta_t) against the rate among the user's other messages (theta_i).
* ``unit: day`` (the pattern-policy-0.1.0 detector): the rate among the
  Topic_Days of c against the rate among the user's other days with evidence.

Beta posteriors for the two sides are compared with a seeded Monte Carlo
(Pi = P(theta_t > theta_i)). The spread gates count days under both units: the
topic must come up on enough separate days over a long enough span, with a
baseline from enough other days. m is the number of (topic, emotion) pairs of
the history that pass the spread gates, counted before corrections. The
threshold is pi_0 under ``multiplicity: none`` and 1 - (1 - pi_0) / m under
``bonferroni``. That is a Bonferroni-style approximation: it treats Pi, a
posterior probability of direction, like one minus a one-sided p-value, so no
family-wise error rate is guaranteed. The primary Pi must reach the threshold,
and so must the Jeffreys Pi when the policy requires robustness.

The insight is a hedged question. It says two things came up together and
never asserts a cause. Missing policy -> no insights (fails safe).

``score_candidates`` scores every (topic, emotion) pair of one history and
``select_insights`` applies the Pi gates, corrections, ordering and cap.
``detect_pattern_insights`` is the two in sequence.
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date
from functools import cached_property

from app.longitudinal.patterns import DIFFICULT, build_question
from app.longitudinal.stats import beta_posterior, prob_greater
from app.reasoning.evidence import EvidenceItem, TopicCues, emotion_days, topic_days
from app.reasoning.policy import Multiplicity, PatternPolicy, Unit

MAX_INSIGHTS = 2
MAX_EVIDENCE_IDS = 5
_DEFAULT_CLARIFY = 0.55
_UNITS = ("day", "message")
_MULTIPLICITIES = ("none", "bonferroni")


@dataclass(frozen=True)
class PatternInsight:
    key: str  # "<topic>:<emotion>"
    topic: str
    emotion: str
    pi_primary: float
    pi_jeffreys: float
    n: int  # topic units (days or messages, see ``unit``)
    k: int  # topic units that show the emotion
    n_i: int  # non-topic units
    k_i: int  # non-topic units that show the emotion
    evidence_ids: list[str] = field(default_factory=list)
    question: str = ""
    policy_version: str = ""
    # Set by ``select_insights``; None on an insight built anywhere else.
    unit: Unit | None = None  # what n, k, n_i and k_i count
    topic_days: int | None = None  # Topic_Days of the topic, the same under both units
    m: int | None = None  # pairs of the history that pass the spread gates
    threshold: float | None = None  # the threshold the Pi values had to reach


@dataclass(frozen=True)
class ScoredCandidate:
    """One (topic, difficult emotion) pair scored on one history.

    ``n``, ``k``, ``n_i`` and ``k_i`` count in ``unit``. ``topic_days``,
    ``span_days`` and ``non_topic_days`` count days under both units and feed
    the spread gates. ``pi_primary`` and ``pi_jeffreys`` are computed with
    ``policy`` on first access and then cached, so a caller pays only for the
    Monte Carlo runs it reads and never repeats one.
    """

    key: str  # "<topic>:<emotion>"
    topic: str
    emotion: str
    unit: Unit
    n: int  # topic units
    k: int  # topic units that show the emotion
    n_i: int  # non-topic units
    k_i: int  # non-topic units that show the emotion
    topic_days: int  # days with an item that contains the topic
    span_days: int  # first to last topic-day
    non_topic_days: int  # days holding a non-topic unit (the spread-gate count)
    non_pi_gates_pass: bool  # spread gates: min topic-days, min span, min non-topic days
    evidence_ids: tuple[str, ...]  # up to 5 most recent topic-and-emotion items
    question: str
    policy: PatternPolicy = field(repr=False, compare=False)

    @cached_property
    def pi_primary(self) -> float:
        return _pi(self.k, self.n, self.k_i, self.n_i, self.policy.priors.primary, self.policy)

    @cached_property
    def pi_jeffreys(self) -> float:
        return _pi(self.k, self.n, self.k_i, self.n_i, self.policy.priors.jeffreys, self.policy)


@dataclass(frozen=True)
class _Counts:
    n: int
    k: int
    n_i: int
    k_i: int
    hits: list[EvidenceItem]  # the items the evidence ids are taken from


# An evidence item with the difficult emotions it shows (at most one).
_Flagged = tuple[EvidenceItem, frozenset[str]]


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


def _shows(item: EvidenceItem, min_conf: float) -> frozenset[str]:
    """Emotions for which ``item`` is an Emotion_Message.

    The Emotion_Day rule applied to one item, so the emotion rule keeps one
    definition (``emotion_days``).
    """
    return frozenset(e for e in DIFFICULT if emotion_days([item], e, min_conf))


def _day_counts(
    evidence: Sequence[EvidenceItem],
    t_days: set[date],
    non_topic: set[date],
    e_days: set[date],
) -> _Counts:
    """``unit: day`` (0.1.0): Topic_Days against the other days with evidence."""
    both = t_days & e_days
    return _Counts(
        n=len(t_days),
        k=len(both),
        n_i=len(non_topic),
        k_i=len(non_topic & e_days),
        hits=[i for i in evidence if i.day in both],  # every item on those days
    )


def _message_counts(on: Sequence[_Flagged], off: Sequence[_Flagged], emotion: str) -> _Counts:
    """``unit: message``: topic messages against the user's other messages."""
    hits = [item for item, shown in on if emotion in shown]
    return _Counts(
        n=len(on),
        k=len(hits),
        n_i=len(off),
        k_i=sum(1 for _, shown in off if emotion in shown),
        hits=hits,
    )


def _threshold(pi_0: float, m: int, multiplicity: str) -> float:
    """The value both Pi values must reach. Called only when m >= 1."""
    if multiplicity == "none":
        return pi_0
    if multiplicity == "bonferroni":
        return 1.0 - (1.0 - pi_0) / m
    raise ValueError(f"unknown multiplicity setting: {multiplicity!r}")


def score_candidates(
    items: Iterable[EvidenceItem],
    *,
    policy: PatternPolicy,
    thresholds: Mapping[str, float],
    topics: TopicCues,
) -> list[ScoredCandidate]:
    """Every (topic, difficult emotion) pair of one history, in topic then emotion order.

    Counts are in ``policy.unit`` (see the module docstring). Spread-gate
    counts, evidence ids and the hedged question are computed here; the Pi
    values are computed lazily (see ``ScoredCandidate``). No gate is applied.
    """
    if policy.unit not in _UNITS:
        raise ValueError(f"unknown counting unit: {policy.unit!r}")
    by_message = policy.unit == "message"
    evidence = list(items)
    min_conf = _clarify(thresholds)
    all_days = {i.day for i in evidence}
    e_days_by = {e: emotion_days(evidence, e, min_conf) for e in DIFFICULT}
    flagged = [(i, _shows(i, min_conf)) for i in evidence]
    out: list[ScoredCandidate] = []

    for topic in topics.topic_keys:
        t_days = topic_days(evidence, topic)
        span = _span_days(t_days)
        non_topic = all_days - t_days  # days with evidence and no topic item
        on = [f for f in flagged if topic in f[0].topics]
        off = [f for f in flagged if topic not in f[0].topics]
        # Days holding a non-topic unit: under `message` a day with both a
        # topic item and another item counts, under `day` it does not.
        non_topic_days = len({i.day for i, _ in off}) if by_message else len(non_topic)
        gates = (
            len(t_days) >= policy.min_topic_days
            and span >= policy.min_span_days
            and non_topic_days >= policy.min_non_topic_days
        )
        for emotion in DIFFICULT:
            if by_message:
                counts = _message_counts(on, off, emotion)
            else:
                counts = _day_counts(evidence, t_days, non_topic, e_days_by[emotion])
            hits = sorted(counts.hits, key=lambda i: (i.day, i.message_id))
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
                    unit=policy.unit,
                    n=counts.n,
                    k=counts.k,
                    n_i=counts.n_i,
                    k_i=counts.k_i,
                    topic_days=len(t_days),
                    span_days=span,
                    non_topic_days=non_topic_days,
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
    multiplicity: Multiplicity | None = None,
) -> list[PatternInsight]:
    """Apply the Pi gates, corrections, ordering and the cap to scored candidates.

    ``candidates`` are all the candidates of one history, as returned by
    ``score_candidates``. m is the number of them that pass the spread gates,
    counted before corrections, so rejecting one insight never lowers the bar
    for another. Each candidate is judged by the policy it was scored with;
    ``pi_0`` and ``multiplicity``, when given, replace that policy's values
    (used by the sensitivity grid and the ablation of the synthetic
    evaluation). Every other policy value stays as scored.
    """
    if multiplicity is not None and multiplicity not in _MULTIPLICITIES:
        raise ValueError(f"unknown multiplicity setting: {multiplicity!r}")
    pool = list(candidates)
    m = sum(1 for c in pool if c.non_pi_gates_pass)
    found: list[PatternInsight] = []
    for c in pool:
        if not c.non_pi_gates_pass or c.key in rejected_keys:
            continue
        threshold = _threshold(
            c.policy.pi_0 if pi_0 is None else pi_0,
            m,
            c.policy.multiplicity if multiplicity is None else multiplicity,
        )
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
                unit=c.unit,
                topic_days=c.topic_days,
                m=m,
                threshold=threshold,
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
