"""Counting unit and multiplicity correction of the recurrence insights (task 5.5).

(a) ``unit: day`` with ``multiplicity: none`` reproduces the pattern-policy-0.1.0
    detector. ``fixtures/insights_day_none_expected.json`` holds the output of
    ``score_candidates`` and ``select_insights`` at commit b8c7794, captured
    before task 5.5 changed any code: 0.1.0 policy values with 2000 Monte Carlo
    samples, pi_0 0.90 and 0.99, with and without a correction, on the
    histories of ``test_insights.py`` and on seeded synthetic users (seed 7,
    two injected and two control users per language). Synthetic users are
    stored as generator arguments plus a SHA-256 digest of their evidence, so
    a generator change fails here instead of comparing different inputs.
(b) Message-level counts on a history with several messages per day.
(c) The corrected threshold 1 - (1 - pi_0) / m for a known m.
(d) The Jeffreys gate uses the corrected threshold.

Loader validation of ``unit`` and ``multiplicity`` is in ``test_pattern_policy.py``.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import sys
from datetime import date, timedelta
from functools import cache
from pathlib import Path

import pytest

from app.reasoning.evidence import EvidenceItem, TopicCues
from app.reasoning.insights import (
    PatternInsight,
    ScoredCandidate,
    detect_pattern_insights,
    score_candidates,
    select_insights,
)
from app.reasoning.policy import PatternPolicy, Priors, load_policy

FIXTURE = Path(__file__).parent / "fixtures" / "insights_day_none_expected.json"
DOC = json.loads(FIXTURE.read_text(encoding="utf-8"))
CUES = TopicCues.load()
TH = {"clarify": 0.55}
_GENERATOR = Path(__file__).resolve().parents[2] / "ml" / "eval" / "synthetic_history.py"

# ---------------------------------------------------------------- (a) fixture


def _generator():
    name = "synthetic_history"
    if name not in sys.modules:
        spec = importlib.util.spec_from_file_location(name, _GENERATOR)
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)
    return sys.modules[name]


@cache
def _cohort(language: str, seed: int, n_injected: int, n_controls: int) -> tuple:
    sh = _generator()
    config = sh.GeneratorConfig(seed=seed)
    return tuple(sh.generate_cohort(language, n_injected, n_controls, config, CUES))


def _digest(items: list[EvidenceItem]) -> str:
    rows = [i.model_dump(mode="json") for i in items]
    blob = json.dumps(rows, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()


def _case_items(case: dict) -> list[EvidenceItem]:
    if case["source"] == "hand":
        return [EvidenceItem.model_validate(row) for row in case["items"]]
    g = case["generator"]
    user = _cohort(g["language"], g["seed"], g["n_injected"], g["n_controls"])[g["position"]]
    items = list(user.items)
    assert user.user_id == g["user_id"]
    assert [list(p) for p in user.injected_pairs] == g["injected_pairs"]
    assert len(items) == g["n_items"] and _digest(items) == g["items_sha256"]
    return items


def _day_none_policy() -> PatternPolicy:
    """The recorded 0.1.0 values plus the two settings that reproduce 0.1.0."""
    return PatternPolicy.model_validate(
        {
            **DOC["policy_0_1_0"],
            "unit": "day",
            "multiplicity": "none",
            "mc_samples": DOC["mc_samples"],
        }
    )


def _candidate_row(c: ScoredCandidate) -> dict:
    # Pi is recorded only for candidates that pass the spread gates, the only
    # ones select_insights reads (see the fixture description).
    gated = c.non_pi_gates_pass
    return {
        "key": c.key, "topic": c.topic, "emotion": c.emotion,
        "n": c.n, "k": c.k, "n_i": c.n_i, "k_i": c.k_i,
        "span_days": c.span_days, "non_pi_gates_pass": gated,
        "evidence_ids": list(c.evidence_ids), "question": c.question,
        "pi_primary": c.pi_primary if gated else None,
        "pi_jeffreys": c.pi_jeffreys if gated else None,
    }


_INSIGHT_FIELDS = (
    "key", "topic", "emotion", "pi_primary", "pi_jeffreys", "n", "k", "n_i", "k_i",
    "evidence_ids", "question", "policy_version",
)


def _insight_row(ins: PatternInsight) -> dict:
    return {f: getattr(ins, f) for f in _INSIGHT_FIELDS}


def test_fixture_covers_hand_and_synthetic_histories_with_insights():
    sources = [c["source"] for c in DOC["cases"]]
    assert sources.count("hand") == 9 and sources.count("synthetic") == 8
    assert DOC["topic_cues_version"] == CUES.version  # same labels and topic keys
    surfaced = [s for c in DOC["cases"] for s in c["selections"] if s["insights"]]
    assert surfaced  # the comparison below is not vacuous


@pytest.mark.parametrize("case", DOC["cases"], ids=[c["name"] for c in DOC["cases"]])
def test_day_none_reproduces_the_0_1_0_detector(case):
    policy = _day_none_policy()
    items = _case_items(case)
    th = DOC["thresholds"]
    candidates = score_candidates(items, policy=policy, thresholds=th, topics=CUES)
    assert [_candidate_row(c) for c in candidates] == case["candidates"]
    m = sum(c.non_pi_gates_pass for c in candidates)
    for sel in case["selections"]:
        rejected = frozenset(sel["rejected_keys"])
        got = select_insights(candidates, rejected_keys=rejected, pi_0=sel["pi_0"])
        assert [_insight_row(i) for i in got] == sel["insights"]
        for ins in got:  # Requirement 4.19 fields under day + none
            assert (ins.unit, ins.topic_days, ins.m, ins.threshold) == (
                "day", ins.n, m, sel["pi_0"]
            )
        if sel["pi_0"] == policy.pi_0:  # the production entry point at the policy's pi_0
            direct = detect_pattern_insights(
                items, policy=policy, thresholds=th, rejected_keys=rejected, topics=CUES
            )
            assert direct == got


def test_shipped_policy_is_0_1_0_plus_unit_and_multiplicity():
    shipped = load_policy()
    assert shipped is not None
    assert (shipped.version, shipped.unit, shipped.multiplicity) == (
        "pattern-policy-0.2.0", "message", "bonferroni"
    )
    old = {k: v for k, v in DOC["policy_0_1_0"].items() if k != "version"}
    assert shipped.model_dump(exclude={"version", "unit", "multiplicity"}) == old


# ------------------------------------------------------ hand-made histories

D0 = date(2026, 1, 1)
SAD = {"joy": 0.02, "sadness": 0.9, "fear_anxiety": 0.03, "anger": 0.02, "neutral": 0.03}
NEU = {"joy": 0.05, "sadness": 0.05, "fear_anxiety": 0.05, "anger": 0.05, "neutral": 0.8}
WEAK = {**SAD, "sadness": 0.4, "neutral": 0.38}  # top label below threshold.clarify
T6 = 1 - (1 - 0.90) / 6  # corrected threshold for m = 6 at pi_0 0.90


def _item(i: int, offset: int, topics: list[str], probs: dict | None) -> EvidenceItem:
    return EvidenceItem(
        id=f"e{i}",
        message_id=f"m{i}",
        day=D0 + timedelta(days=offset),
        language="en",
        topics=topics,
        emotion_probs=probs,
        topic_cues_version="t",
    )


def _fast(**update) -> PatternPolicy:
    """The shipped policy (message, bonferroni) with 2000 Monte Carlo samples."""
    p = load_policy()
    assert p is not None
    return p.model_copy(update={"mc_samples": 2000, **update})


def _scored(items: list[EvidenceItem], policy: PatternPolicy) -> dict[str, ScoredCandidate]:
    return {c.key: c for c in score_candidates(items, policy=policy, thresholds=TH, topics=CUES)}


def _detect(items, policy, rejected=frozenset()) -> list[PatternInsight]:
    return detect_pattern_insights(
        items, policy=policy, thresholds=TH, rejected_keys=rejected, topics=CUES
    )


def _two_passing_topics(work_sad: int, other_sad: int) -> list[EvidenceItem]:
    """One message per day, so day and message counts agree.

    work (5 days, span 20) and study (3 days, span 15) pass the spread gates;
    money (3 days, span 7) fails the 14-day span, so m = 2 topics x 3 emotions
    = 6. work:sadness compares ``work_sad`` of the 5 work messages with
    ``other_sad`` of the 10 other messages (study and money messages are calm).
    """
    work = [
        _item(i, o, ["work"], SAD if i < work_sad else NEU)
        for i, o in enumerate((0, 5, 10, 15, 20))
    ]
    study = [_item(10 + i, o, ["study"], NEU) for i, o in enumerate((1, 8, 16))]
    money = [_item(20 + i, o, ["money"], NEU) for i, o in enumerate((2, 6, 9))]
    other = [
        _item(30 + i, o, [], SAD if i < other_sad else NEU)
        for i, o in enumerate((3, 4, 7, 11))
    ]
    return work + study + money + other


# ------------------------------------------------------- (b) message counts


def test_message_counts_on_days_with_several_messages():
    items = [
        _item(1, 0, ["work"], SAD), _item(2, 0, [], NEU), _item(3, 0, [], SAD),
        _item(4, 7, ["work"], NEU), _item(5, 7, ["work"], SAD),
        _item(6, 14, ["work"], SAD),
        _item(7, 3, [], NEU),
        _item(8, 10, [], NEU), _item(9, 10, [], SAD),
        _item(10, 12, [], WEAK),  # below threshold.clarify: in n_i, never in k_i
        _item(11, 5, [], None),  # no emotion distribution: in n_i, never in k_i
    ]
    gate = {"min_non_topic_days": 5}
    msg = _scored(items, _fast(**gate))["work:sadness"]
    day = _scored(items, _fast(unit="day", **gate))["work:sadness"]
    # Messages: 4 work messages (3 sad) against the 7 other messages (2 sad).
    assert (msg.unit, msg.n, msg.k, msg.n_i, msg.k_i) == ("message", 4, 3, 7, 2)
    # Days: 3 work days (all with a sad message) against 4 other days (1 sad).
    assert (day.unit, day.n, day.k, day.n_i, day.k_i) == ("day", 3, 3, 4, 1)
    # The spread gates count days under both units. Day 0 holds a work message
    # and other messages, so it is a non-topic day only under `message`.
    assert (msg.topic_days, msg.span_days, msg.non_topic_days) == (3, 14, 5)
    assert (day.topic_days, day.span_days, day.non_topic_days) == (3, 14, 4)
    assert msg.non_pi_gates_pass and not day.non_pi_gates_pass
    # Evidence: the sad work messages, against every message on a sad work day.
    assert msg.evidence_ids == ("e1", "e5", "e6")
    assert day.evidence_ids == ("e2", "e3", "e4", "e5", "e6")


# ---------------------------------------------------- (c) corrected threshold


def test_corrected_threshold_for_m_6():
    policy = _fast()
    assert (policy.pi_0, policy.multiplicity) == (0.90, "bonferroni")
    between = _two_passing_topics(work_sad=3, other_sad=2)
    candidates = score_candidates(between, policy=policy, thresholds=TH, topics=CUES)
    assert sum(c.non_pi_gates_pass for c in candidates) == 6
    pair = next(c for c in candidates if c.key == "work:sadness")
    assert 0.90 <= pair.pi_primary < T6 and 0.90 <= pair.pi_jeffreys < T6

    # none: the pair reaches pi_0 and surfaces. bonferroni: it misses 1 - 0.10/6.
    (ins,) = _detect(between, policy.model_copy(update={"multiplicity": "none"}))
    assert (ins.key, ins.unit, ins.topic_days, ins.m, ins.threshold) == (
        "work:sadness", "message", 5, 6, 0.90
    )
    assert (ins.n, ins.k, ins.n_i, ins.k_i) == (5, 3, 10, 2)
    assert _detect(between, policy) == []

    # A clear pattern surfaces under bonferroni and records the threshold used.
    (strong,) = _detect(_two_passing_topics(work_sad=5, other_sad=1), policy)
    assert (strong.key, strong.m) == ("work:sadness", 6)
    assert strong.threshold == pytest.approx(T6)

    # m leaves out topics that fail a spread gate: with a 7-day span money passes.
    wide = policy.model_copy(update={"multiplicity": "none", "min_span_days": 7})
    assert [i.m for i in _detect(between, wide)] == [9]

    # m counts pairs before corrections. Leaving out the five other passing
    # keys would give m = 1 and the threshold 0.90, which this pair reaches.
    others = {
        "study:sadness", "study:fear_anxiety", "study:anger", "work:fear_anxiety", "work:anger",
    }
    assert select_insights(candidates, rejected_keys=others) == []
    (kept,) = select_insights(candidates, rejected_keys=others, multiplicity="none")
    assert (kept.key, kept.m) == ("work:sadness", 6)


# ------------------------------------------------------- (d) Jeffreys gate


def test_jeffreys_gate_uses_the_corrected_threshold():
    # A stronger prior in the policy's Jeffreys slot pulls that Pi between pi_0
    # and the corrected threshold; the primary Pi stays above both.
    policy = _fast(priors=Priors(primary=1.0, jeffreys=10.0))
    items = _two_passing_topics(work_sad=5, other_sad=1)
    candidates = score_candidates(items, policy=policy, thresholds=TH, topics=CUES)
    pair = next(c for c in candidates if c.key == "work:sadness")
    assert pair.pi_primary >= T6 and 0.90 <= pair.pi_jeffreys < T6
    assert select_insights(candidates) == []  # bonferroni: the Jeffreys gate blocks
    assert [i.key for i in select_insights(candidates, multiplicity="none")] == ["work:sadness"]
    lenient = policy.model_copy(update={"require_prior_robust": False})
    (ins,) = _detect(items, lenient)
    assert ins.key == "work:sadness" and ins.threshold == pytest.approx(T6)


def test_unknown_unit_or_multiplicity_raises():
    items = _two_passing_topics(work_sad=3, other_sad=2)
    with pytest.raises(ValueError, match="unit"):
        score_candidates(items, policy=_fast(unit="week"), thresholds=TH, topics=CUES)
    candidates = score_candidates(items, policy=_fast(), thresholds=TH, topics=CUES)
    with pytest.raises(ValueError, match="multiplicity"):
        select_insights(candidates, multiplicity="holm")
