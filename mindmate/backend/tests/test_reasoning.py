"""Tests for the reasoning engine + uncertainty gate (data-driven strategy)."""

import pytest

from app.reasoning import ReasoningInput, load_engine


@pytest.fixture(scope="module")
def engine():
    return load_engine()


def test_crisis_overrides_everything(engine):
    # Even with high confidence + positive emotion, crisis wins.
    d = engine.decide(ReasoningInput(emotion="joy", confidence=0.99, crisis=True))
    assert d.strategy == "crisis_response"
    assert d.matched_rule == "crisis_overrides_everything"


def test_low_confidence_clarifies(engine):
    d = engine.decide(ReasoningInput(emotion="sadness", confidence=0.10))
    assert d.strategy == "clarify"
    assert d.matched_rule == "low_confidence_clarifies"


def test_confident_distress_reflects(engine):
    for emo in ("sadness", "fear_anxiety", "anger"):
        d = engine.decide(ReasoningInput(emotion=emo, confidence=0.95))
        assert d.strategy == "reflect", emo


def test_confident_positive_supports(engine):
    for emo in ("joy", "neutral"):
        d = engine.decide(ReasoningInput(emotion=emo, confidence=0.95))
        assert d.strategy == "support", emo


def test_confidence_exactly_at_threshold_is_not_low(engine):
    # threshold is 0.55; strictly-below triggers clarify, so 0.55 does NOT.
    d = engine.decide(ReasoningInput(emotion="anger", confidence=0.55))
    assert d.strategy == "reflect"


def test_decision_carries_provenance(engine):
    d = engine.decide(ReasoningInput(emotion="joy", confidence=0.9))
    assert d.rule_table_version.startswith("reasoning-rules-")
    assert d.threshold_version.startswith("thresholds-")
    assert "clarify" in d.thresholds_used


def test_invalid_emotion_rejected():
    with pytest.raises(ValueError):
        ReasoningInput(emotion="depressed", confidence=0.5)


def test_confidence_range_enforced():
    with pytest.raises(ValueError):
        ReasoningInput(emotion="joy", confidence=1.5)


# ---- Phase C: new inputs and conditions ------------------------------------


def _engine_with(rules, thresholds=None):
    from app.reasoning.engine import ReasoningEngine

    return ReasoningEngine(
        {"version": "reasoning-rules-test", "rules": rules, "default_strategy": "clarify"},
        thresholds or {"version": "thresholds-test", "clarify": 0.55},
    )


def test_rule_table_version_is_0_2_0(engine):
    d = engine.decide(ReasoningInput(emotion="joy", confidence=0.9))
    assert d.rule_table_version == "reasoning-rules-0.2.0"


def test_new_fields_default_to_phase_b_behaviour():
    inp = ReasoningInput(emotion="sadness", confidence=0.9)
    assert inp.pattern_available is False
    assert inp.concern_available is False
    assert inp.concern_ambiguous is False
    assert inp.trend == "not_enough_evidence"


def test_ambiguous_concern_clarifies_when_confident(engine):
    d = engine.decide(
        ReasoningInput(
            emotion="sadness",
            confidence=0.95,
            concern_available=True,
            concern_ambiguous=True,
        )
    )
    assert d.strategy == "clarify"
    assert d.matched_rule == "ambiguous_concern_clarifies"


def test_ambiguous_without_available_concern_is_ignored(engine):
    d = engine.decide(
        ReasoningInput(emotion="sadness", confidence=0.95, concern_ambiguous=True)
    )
    assert d.strategy == "reflect"


def test_unambiguous_concern_does_not_change_strategy(engine):
    d = engine.decide(
        ReasoningInput(emotion="anger", confidence=0.95, concern_available=True)
    )
    assert d.strategy == "reflect"


def test_crisis_beats_ambiguous_concern(engine):
    d = engine.decide(
        ReasoningInput(
            emotion="joy",
            confidence=0.99,
            crisis=True,
            concern_available=True,
            concern_ambiguous=True,
        )
    )
    assert d.strategy == "crisis_response"


def test_low_confidence_rule_precedes_ambiguity_rule(engine):
    d = engine.decide(
        ReasoningInput(
            emotion="sadness",
            confidence=0.1,
            concern_available=True,
            concern_ambiguous=True,
        )
    )
    assert d.matched_rule == "low_confidence_clarifies"


def test_pattern_available_condition():
    eng = _engine_with([{"name": "p", "when": {"pattern_available": True}, "strategy": "reflect"}])
    assert eng.decide(ReasoningInput(emotion="joy", confidence=0.9)).strategy == "clarify"
    d = eng.decide(ReasoningInput(emotion="joy", confidence=0.9, pattern_available=True))
    assert d.strategy == "reflect" and d.matched_rule == "p"


def test_concern_available_condition():
    eng = _engine_with([{"name": "c", "when": {"concern_available": True}, "strategy": "support"}])
    d = eng.decide(ReasoningInput(emotion="joy", confidence=0.9, concern_available=True))
    assert d.strategy == "support"


def test_trend_in_condition():
    eng = _engine_with([{"name": "t", "when": {"trend_in": ["falling"]}, "strategy": "support"}])
    assert eng.decide(ReasoningInput(emotion="joy", confidence=0.9)).matched_rule == "__default__"
    d = eng.decide(ReasoningInput(emotion="joy", confidence=0.9, trend="falling"))
    assert d.matched_rule == "t"


def test_unknown_condition_names_the_rule():
    eng = _engine_with([{"name": "bad_rule", "when": {"bogus": 1}, "strategy": "clarify"}])
    with pytest.raises(ValueError, match="bad_rule"):
        eng.decide(ReasoningInput(emotion="joy", confidence=0.9))


def test_unknown_strategy_names_the_rule():
    with pytest.raises(ValueError, match="bad_strat"):
        _engine_with([{"name": "bad_strat", "when": {}, "strategy": "diagnose"}])


def test_invalid_trend_rejected():
    with pytest.raises(ValueError):
        ReasoningInput(emotion="joy", confidence=0.5, trend="sideways")
