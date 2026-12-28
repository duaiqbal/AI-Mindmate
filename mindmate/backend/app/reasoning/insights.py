"""S3 recurrence insights: does a difficult feeling recur on topic days?

For a topic c and a difficult emotion e the evidence days are split into
topic-days T and non-topic days N. Beta posteriors for the emotion rate on
each side are compared with a seeded Monte Carlo (Pi = P(theta_t > theta_i)).
An insight surfaces only when every policy gate passes, with both the
uniform and the Jeffreys prior when the policy requires robustness.

The insight is a hedged question. It says two things came up together and
never asserts a cause. Missing policy -> no insights (fails safe).
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date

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
    min_conf = _clarify(thresholds)
    all_days = {i.day for i in evidence}
    found: list[PatternInsight] = []

    for topic in topics.topic_keys:
        t_days = topic_days(evidence, topic)
        n = len(t_days)
        if n < policy.min_topic_days or _span_days(t_days) < policy.min_span_days:
            continue
        non_topic = all_days - t_days
        n_i = len(non_topic)
        if n_i < policy.min_non_topic_days:
            continue
        for emotion in DIFFICULT:
            key = f"{topic}:{emotion}"
            if key in rejected_keys:
                continue
            e_days = emotion_days(evidence, emotion, min_conf)
            k = len(t_days & e_days)
            k_i = len(non_topic & e_days)

            pi_primary = _pi(k, n, k_i, n_i, policy.priors.primary, policy)
            if pi_primary < policy.pi_0:
                continue
            pi_jeffreys = _pi(k, n, k_i, n_i, policy.priors.jeffreys, policy)
            if policy.require_prior_robust and pi_jeffreys < policy.pi_0:
                continue

            hits = sorted(
                (i for i in evidence if i.day in t_days and i.day in e_days),
                key=lambda i: (i.day, i.message_id),
            )
            recent = hits[-MAX_EVIDENCE_IDS:]
            language = recent[-1].language if recent else "en"
            label = topics.labels.get(topic, {}).get(
                language if language in ("en", "roman_ur") else "en", topic
            )
            found.append(
                PatternInsight(
                    key=key,
                    topic=topic,
                    emotion=emotion,
                    pi_primary=pi_primary,
                    pi_jeffreys=pi_jeffreys,
                    n=n,
                    k=k,
                    n_i=n_i,
                    k_i=k_i,
                    evidence_ids=[i.id or i.message_id for i in recent],
                    question=build_question(label, emotion, language),
                    policy_version=policy.version,
                )
            )

    found.sort(key=lambda ins: (-ins.pi_primary, ins.key))
    return found[:MAX_INSIGHTS]
