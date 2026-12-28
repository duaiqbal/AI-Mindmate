"""ReasoningFrame and build_frame (task 7.4)."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.reasoning.concerns import (
    ConcernResult,
    RankedConcern,
    load_alternatives,
    load_concern_ontology,
)
from app.reasoning.frame import ReasoningFrame, ReasoningTrace, build_frame
from app.reasoning.insights import PatternInsight
from app.reasoning.policy import load_policy

ONTO = load_concern_ontology()
ALTS = load_alternatives()
POLICY = load_policy()
C1, C2 = ONTO.ids()[0], ONTO.ids()[1]


def _insight() -> PatternInsight:
    return PatternInsight(
        key="study:fear_anxiety", topic="study", emotion="fear_anxiety",
        pi_primary=0.95, pi_jeffreys=0.95, n=5, k=4, n_i=10, k_i=1,
        evidence_ids=["e1", "e2"], question="Does study come up with worry? Or am I off?",
    )


def _result(ambiguous: bool, counts=(5, 1)) -> ConcernResult:
    return ConcernResult(
        ranking=(
            RankedConcern(C1, counts[0], 0.6, (0.4, 0.8)),
            RankedConcern(C2, counts[1], 0.3, (0.1, 0.5)),
        ),
        ambiguous=ambiguous,
        total_days=sum(counts),
    )


def _frame(**kw):
    base = dict(strategy="reflect", language="en", text="I am tired", emotion="sadness",
                nuances=["tired"], ontology=ONTO, alternatives=ALTS, policy=POLICY)
    base.update(kw)
    return build_frame(**base)


def test_fields_populated_with_pattern():
    f = _frame(insights=[_insight()], concern_result=_result(False),
               evidence_snippets=["exam stress again"])
    assert f.strategy == "reflect" and f.language == "en" and f.band == "none"
    assert f.observations == ["I am tired", "exam stress again"]
    assert f.possible_feelings == ["tired"]
    assert f.pattern_question and f.evidence_ids == ["e1", "e2"]
    assert f.allowed_claims == [ONTO.concerns[0].labels["en"]]
    assert 2 <= len(f.alternatives) <= 3
    assert f.must_end_with_question is True


def test_no_pattern_means_no_question_and_no_alternatives():
    f = _frame(concern_result=_result(False))
    assert f.pattern_question is None
    assert f.alternatives == [] and f.evidence_ids == []
    assert f.must_end_with_question is False


def test_pattern_ignored_for_clarify():
    f = _frame(strategy="clarify", insights=[_insight()])
    assert f.pattern_question is None
    assert f.must_end_with_question is True


def test_act_without_question_drops_pattern_and_closing_question():
    f = _frame(insights=[_insight()], concern_result=_result(False), question_allowed=False)
    assert f.pattern_question is None and f.evidence_ids == [] and f.alternatives == []
    assert f.must_end_with_question is False
    assert f.allowed_claims == [ONTO.concerns[0].labels["en"]]  # unchanged
    clarify = _frame(strategy="clarify", question_allowed=False)
    assert clarify.strategy == "clarify" and clarify.must_end_with_question is False


@pytest.mark.parametrize("counts", [(5, 5), (3, 0), (0, 0)])
def test_ambiguity_gives_zero_or_two_claims(counts):
    f = _frame(insights=[_insight()], concern_result=_result(True, counts))
    assert len(f.allowed_claims) in (0, 2)


def test_crisis_builds_nothing():
    assert _frame(strategy="crisis_response") is None


def test_extra_fields_and_bad_strategy_rejected():
    f = _frame()
    with pytest.raises(ValidationError):
        ReasoningFrame.model_validate({**f.model_dump(), "diagnosis": "x"})
    with pytest.raises(ValidationError):
        ReasoningFrame.model_validate({**f.model_dump(), "strategy": "crisis_response"})


def test_observations_truncated_to_policy_limit():
    limit = POLICY.observation_max_chars
    long = "word " * 200
    f = _frame(text=long, evidence_snippets=[long + "x"])
    assert f.observations and all(len(o) <= limit for o in f.observations)


def test_roman_ur_language_labels():
    f = _frame(language="roman_ur", insights=[_insight()], concern_result=_result(False))
    assert f.allowed_claims == [ONTO.concerns[0].labels["roman_ur"]]
    assert f.alternatives


def test_frame_and_trace_round_trip():
    f = _frame(insights=[_insight()], concern_result=_result(False))
    assert ReasoningFrame.model_validate_json(f.model_dump_json()) == f
    t = ReasoningTrace(rule_id="r", strategy="reflect", versions={"a": "unavailable"})
    assert ReasoningTrace.model_validate_json(t.model_dump_json()) == t
