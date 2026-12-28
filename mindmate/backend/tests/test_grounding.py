"""Grounding checks in the output validator (Phase C task 8.2)."""

from __future__ import annotations

from app.reasoning.frame import ReasoningFrame
from app.validator.output_validator import validate_or_fallback, validate_reply

ALT = "Maybe it is more about how much is due at once than about any one subject."


def _frame(**kw) -> ReasoningFrame:
    base = {"strategy": "reflect", "language": "en"}
    base.update(kw)
    return ReasoningFrame(**base)


def test_concern_term_outside_allowed_claims_is_flagged():
    frame = _frame(allowed_claims=["academic pressure"])
    r = validate_reply("Is it about money worry for you?", "en", frame)
    assert "ungrounded_claim" in r.violations
    assert not r.ok


def test_allowed_term_passes():
    frame = _frame(allowed_claims=["money worry"])
    r = validate_reply("Is it about money worry for you?", "en", frame)
    assert r.ok, r.violations


def test_no_allowed_claims_flags_any_concern_term():
    r = validate_reply("Maybe family tension is part of it.", "en", _frame())
    assert "ungrounded_claim" in r.violations


def test_trailing_quote_bracket_after_question_mark_ok():
    frame = _frame(must_end_with_question=True)
    cases = ['Does that fit? "', "Does that fit?)", "Does that fit?\u201d  \n", "Does that fit?]"]
    for text in cases:
        assert "missing_question" not in validate_reply(text, "en", frame).violations, text


def test_urdu_question_mark_accepted():
    frame = _frame(language="roman_ur", must_end_with_question=True)
    r = validate_reply("Kya yeh theek hai\u061f", "roman_ur", frame)
    assert "missing_question" not in r.violations


def test_missing_question_flagged():
    frame = _frame(must_end_with_question=True)
    r = validate_reply("That sounds heavy.", "en", frame)
    assert r.violations == ["missing_question"]


def test_missing_alternative_only_when_pattern_offered():
    offered = _frame(
        pattern_question="Study and worry came up together. Does that fit?",
        alternatives=[ALT],
        must_end_with_question=True,
    )
    r = validate_reply("Study and worry came up together. Does that fit?", "en", offered)
    assert "missing_alternative" in r.violations
    ok = validate_reply(
        "Maybe it is how much is due at once. Does that fit?", "en", offered
    )
    assert "missing_alternative" not in ok.violations
    not_offered = _frame(must_end_with_question=True)
    r = validate_reply("Tell me more?", "en", not_offered)
    assert "missing_alternative" not in r.violations


def test_no_frame_means_no_grounding_checks():
    text = "Maybe family tension is part of it."
    r = validate_reply(text, "en")
    assert r.ok
    assert validate_reply(text, "en", None).violations == []


def test_grounding_violations_are_not_hard():
    r = validate_reply("Maybe family tension is part of it.", "en", _frame())
    assert r.violations and not r.hard_violation
    hard = validate_reply("You have depression.", "en", _frame())
    assert hard.hard_violation


def test_validate_or_fallback_accepts_frame():
    text, result = validate_or_fallback("Maybe family tension.", "en", _frame())
    assert not result.ok
    assert text != "Maybe family tension."
