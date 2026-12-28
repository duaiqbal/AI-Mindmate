"""Phase C branch of ``respond`` (task 9.1): evidence, frame, trace, LLM budget.

Test doubles: a scripted provider behind the real ``LlmGateway`` (the list of
prompts counts the LLM calls) and a classifier stub with a fixed calibrated
distribution. No real model, no real LLM. The crisis phrase is a test
fixture, not lexicon content.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

import app.chat.orchestrator as orchestrator
import app.reasoning.concerns as concerns_mod
import app.reasoning.policy as policy_mod
from app.chat import respond
from app.chat.orchestrator import CURRENT_MESSAGE_ID
from app.chat.persona import _STRATEGY_GUIDE
from app.emotion.classifier import EmotionPrediction
from app.language.normalizer import normalize
from app.llm.gateway import GatewayConfig, LlmGateway
from app.longitudinal.patterns import Turn
from app.reasoning.evidence import EvidenceItem
from app.safety.models import CrisisLexiconEntry
from app.validator.output_validator import (
    fallback_template,
    neutral_fallback_template,
    validate_reply,
)

SAD = {"joy": 0.02, "sadness": 0.9, "fear_anxiety": 0.03, "anger": 0.02, "neutral": 0.03}
JOY = {"joy": 0.9, "sadness": 0.02, "fear_anxiety": 0.02, "anger": 0.02, "neutral": 0.04}
FEAR = {"joy": 0.02, "sadness": 0.03, "fear_anxiety": 0.9, "anger": 0.02, "neutral": 0.03}
LOW = {"joy": 0.1, "sadness": 0.4, "fear_anxiety": 0.3, "anger": 0.1, "neutral": 0.1}

STUDY_TEXT = "My exams went badly again"
MONEY_TEXT = "Rent is due and money is tight again"
# Ends with a question and uses a match term of the presented alternatives.
GROUNDED = (
    "Studies have come up a few times lately. Maybe it is more about how much "
    "is due at once. Does that fit, or am I off?"
)
UNGROUNDED = "That sounds really hard."  # no question, no alternative
VERSION_KEYS = (
    "topic_cues", "pattern_policy", "concerns", "alternatives", "rule_table",
    "thresholds", "model", "lexicon", "validator", "persona",
)


class ProbClassifier:
    """Stands in for the emotion model: a fixed calibrated distribution."""

    def __init__(self, scores: dict[str, float]):
        label = max(scores, key=scores.__getitem__)
        self._p = EmotionPrediction(
            label=label, confidence=scores[label], scores=dict(scores),
            model_version="stub-model",
        )

    def predict(self, text: str, *, language: str = "en") -> EmotionPrediction:
        return self._p


def _gateway(*replies: str):
    """Scripted provider behind the real gateway; ``prompts`` counts LLM calls."""
    prompts: list[str] = []

    def provider(model: str, prompt: str) -> str:
        prompts.append(prompt)
        return replies[min(len(prompts), len(replies)) - 1]

    return LlmGateway(GatewayConfig(model_name="fake"), provider), prompts


def _history(topic: str, topic_days: tuple[int, ...] = (20, 13, 6)) -> list[EvidenceItem]:
    """Sad topic-days (by default three over 20 days) plus six calm non-topic days."""
    today = datetime.now(UTC).date()

    def item(i: int, days_ago: int, topics: list[str], probs: dict) -> EvidenceItem:
        return EvidenceItem(
            id=f"e{i}", message_id=f"m{i}", day=today - timedelta(days=days_ago),
            language="en", topics=topics, emotion_probs=probs,
            topic_cues_version="pattern-topics-0.1.0", model_version="stub-model",
        )

    items = [item(i, d, [topic], SAD) for i, d in enumerate(topic_days)]
    items += [item(10 + i, d, [], JOY) for i, d in enumerate((19, 18, 17, 16, 15, 12))]
    return items


def _study(gateway=None, **kwargs):
    return respond(
        STUDY_TEXT, gateway=gateway, classifier=ProbClassifier(SAD),
        evidence_history=_history("study"), **kwargs,
    )


def test_grounded_pattern_reply_passes_in_one_call_and_is_traced():
    gw, prompts = _gateway(GROUNDED)
    res = _study(gw)
    assert len(prompts) == 1
    assert res.reply == GROUNDED and res.used_fallback is False
    assert res.strategy == "reflect"
    assert [i.key for i in res.insights] == ["study:sadness"]
    frame = res.frame
    assert frame is not None and frame.pattern_question and frame.alternatives
    assert frame.must_end_with_question is True
    assert "or am I off" in prompts[0] and frame.alternatives[0] in prompts[0]
    item = res.evidence_item
    assert item is not None and item.message_id == CURRENT_MESSAGE_ID
    assert item.topics == ["study"] and item.emotion_probs == SAD
    trace = res.reasoning_trace
    assert trace is not None and trace.pipeline == "phase_c"
    assert trace.rule_id == "confident_distress_reflects" and trace.strategy == "reflect"
    assert trace.emotion_probs == SAD
    (pattern,) = trace.patterns
    assert pattern["key"] == "study:sadness" and pattern["surfaced"] is True
    assert pattern["pi_primary"] >= 0.9 and pattern["pi_jeffreys"] >= 0.9
    # Requirement 4.19, shipped policy (message, bonferroni): four study days
    # (three stored plus this message); only study passes the spread gates, so
    # m = 3 and the threshold is 1 - (1 - 0.90) / 3.
    assert (pattern["unit"], pattern["topic_days"], pattern["m"]) == ("message", 4, 3)
    assert pattern["threshold"] == pytest.approx(1 - (1 - 0.90) / 3)
    assert trace.evidence_ids == ["e0", "e1", "e2", CURRENT_MESSAGE_ID]
    assert trace.concern is not None and trace.concern["ranking"]
    assert trace.trend is not None and trace.trend["label"] == "not_enough_evidence"
    assert trace.regenerated is False
    for key in VERSION_KEYS:
        assert trace.versions[key] not in ("", "unavailable"), key


def test_crisis_never_calls_gateway_and_creates_no_evidence(monkeypatch):
    entry = CrisisLexiconEntry(
        phrase=normalize("zz-test-crisis-phrase"), language="en", severity="high"
    )
    monkeypatch.setattr(
        "app.safety.detector.load_crisis_lexicon",
        lambda: ([entry], "test-fixture-lexicon-v1"),
    )

    def no_evidence(*args, **kwargs):
        raise AssertionError("evidence built on the crisis path")

    monkeypatch.setattr(orchestrator, "build_evidence", no_evidence)
    gw, prompts = _gateway(GROUNDED)
    res = respond(
        "zz-test-crisis-phrase", gateway=gw, classifier=ProbClassifier(SAD),
        evidence_history=_history("study"), rejected_keys=set(), mood_points=[],
    )
    assert res.is_crisis is True and res.strategy == "crisis_response"
    assert prompts == []
    assert res.frame is None and res.reasoning_trace is None and res.evidence_item is None
    assert res.insights == []


def test_ambiguous_concern_clarifies_and_offers_no_insight():
    # Money maps to one concern only, with too few days to separate it from
    # the rest, so the engine asks instead of naming a single concern.
    gw, prompts = _gateway("Can you tell me a bit more about that?")
    res = respond(
        MONEY_TEXT, gateway=gw, classifier=ProbClassifier(SAD),
        evidence_history=_history("money"),
    )
    assert res.strategy == "clarify"  # confident sadness would otherwise reflect
    trace = res.reasoning_trace
    assert trace is not None and trace.rule_id == "ambiguous_concern_clarifies"
    assert trace.concern is not None and trace.concern["ambiguous"] is True
    assert trace.concern["concern_available"] and trace.concern["concern_ambiguous"]
    assert [p["surfaced"] for p in trace.patterns] == [False]
    assert res.insights == []
    assert res.frame is not None and res.frame.pattern_question is None
    assert res.frame.allowed_claims == [] and res.frame.must_end_with_question
    assert len(prompts) == 1 and res.reply == "Can you tell me a bit more about that?"


def test_grounding_failure_regenerates_once_naming_the_requirement():
    gw, prompts = _gateway(UNGROUNDED, GROUNDED)
    res = _study(gw)
    assert len(prompts) == 2
    assert "missing_question" in prompts[1] and "missing_alternative" in prompts[1]
    assert res.reply == GROUNDED and res.used_fallback is False
    assert res.reasoning_trace is not None and res.reasoning_trace.regenerated is True


@pytest.mark.parametrize(
    "drafts, earlier",
    [
        ((UNGROUNDED,), None),  # grounding fails on both drafts
        # The first draft repeats an earlier reply (repetition retry); the
        # second fails grounding. The budget is shared: no third call.
        ((GROUNDED, UNGROUNDED), [("user", "Exams again"), ("assistant", GROUNDED)]),
    ],
)
def test_failed_regeneration_falls_back_after_one_retry(drafts, earlier):
    gw, prompts = _gateway(*drafts)
    res = _study(gw, recent_turns=earlier)
    assert len(prompts) == 2
    assert res.reply == neutral_fallback_template("en") and res.used_fallback is True
    assert res.provenance["regenerated"] is True
    assert res.reasoning_trace is not None and res.reasoning_trace.regenerated is True


def test_hard_violation_falls_back_without_regenerating():
    gw, prompts = _gateway(
        "You have depression. Maybe it is how much is due at once, or am I off?"
    )
    res = _study(gw)
    assert len(prompts) == 1
    assert res.reply == fallback_template("en") and res.used_fallback is True
    assert res.reasoning_trace is not None and res.reasoning_trace.regenerated is False


def test_trace_contains_no_message_text():
    text = "My exams with professor Quillfeather went badly again on Tuesday"
    gw, _ = _gateway(GROUNDED)
    res = respond(
        text, gateway=gw, classifier=ProbClassifier(SAD), evidence_history=_history("study")
    )
    assert res.frame is not None and res.frame.observations  # text reached the frame
    assert res.reasoning_trace is not None
    dumped = res.reasoning_trace.model_dump_json()
    assert all(text[i : i + 20] not in dumped for i in range(len(text) - 19))
    assert "Quillfeather" not in dumped


@pytest.mark.parametrize("kwargs", [
    {"rejected_keys": {"study:sadness"}},
    {"dismissed_insights": {"study:sadness"}},
])
def test_corrections_suppress_the_insight(kwargs):
    res = _study(**kwargs)
    assert res.insights == []
    assert res.frame is not None and res.frame.pattern_question is None
    assert res.reasoning_trace is not None and res.reasoning_trace.patterns == []


def test_without_evidence_history_phase_b_is_unchanged():
    history = [Turn("My boss gave me another deadline", "fear_anxiety", "en")]
    text = "Work deadlines are stressing me out again"
    gw_a, prompts_a = _gateway("That sounds heavy. What part is hardest?")
    gw_b, prompts_b = _gateway("That sounds heavy. What part is hardest?")
    a = respond(text, gateway=gw_a, classifier=ProbClassifier(FEAR), history=history)
    b = respond(
        text, gateway=gw_b, classifier=ProbClassifier(FEAR), history=history,
        evidence_history=None, rejected_keys=None, mood_points=None,
    )
    assert a == b and prompts_a == prompts_b
    assert [i.key for i in a.insights] == ["work:fear_anxiety"]  # legacy detector
    assert a.frame is None and a.reasoning_trace is None and a.evidence_item is None
    assert "OBSERVATIONS" not in prompts_a[0]


def test_phase_c_does_not_call_the_legacy_detector(monkeypatch):
    def legacy(*args, **kwargs):
        raise AssertionError("legacy detect_patterns called on the Phase C path")

    monkeypatch.setattr(orchestrator, "detect_patterns", legacy)
    history = [Turn("My boss gave me another deadline", "fear_anxiety", "en")]
    res = respond(
        "Work deadlines are stressing me out again", classifier=ProbClassifier(FEAR),
        history=history, evidence_history=[],
    )
    assert res.strategy == "reflect" and res.insights == []
    assert res.frame is not None and res.reasoning_trace is not None


@pytest.mark.parametrize(
    "module, version_key", [(policy_mod, "pattern_policy"), (concerns_mod, "concerns")]
)
def test_missing_config_falls_back_to_phase_b_and_notes_it(
    monkeypatch, tmp_path, module, version_key
):
    monkeypatch.setattr(module, "_CONFIG_DIR", tmp_path)  # the file is not found
    gw, prompts = _gateway("That sounds heavy. What part is hardest?")
    res = _study(gw)
    assert len(prompts) == 1 and "OBSERVATIONS" not in prompts[0]  # Phase B prompt
    assert res.frame is None
    assert res.reply == "That sounds heavy. What part is hardest?"
    trace = res.reasoning_trace
    assert trace is not None and trace.pipeline == "phase_b_fallback"
    assert trace.versions[version_key] == "unavailable"
    assert trace.patterns == [] and trace.concern is None and trace.evidence_ids == []
    assert trace.trend is not None and trace.trend["label"] == "not_enough_evidence"
    assert res.evidence_item is not None and res.evidence_item.topics == ["study"]


# ---- Fixes after the first implementation (owner-approved) ----


def test_config_fallback_answers_without_insights_and_never_runs_legacy(
    monkeypatch, tmp_path
):
    # Requirement 12.2: evidence history given, so the legacy detector stays
    # off even when a Phase C loader fails and the Phase B prompt answers.
    monkeypatch.setattr(policy_mod, "_CONFIG_DIR", tmp_path)  # policy file not found

    def legacy(*args, **kwargs):
        raise AssertionError("legacy detect_patterns called with evidence history")

    monkeypatch.setattr(orchestrator, "detect_patterns", legacy)
    reply = "That sounds heavy. What part is hardest?"
    gw, prompts = _gateway(reply)
    res = respond(
        "Work deadlines are stressing me out again", gateway=gw,
        classifier=ProbClassifier(FEAR),
        history=[Turn("My boss gave me another deadline", "fear_anxiety", "en")],
        evidence_history=[],
    )
    assert res.strategy == "reflect" and res.insights == []
    assert len(prompts) == 1 and "Possible pattern" not in prompts[0]
    assert res.reply == reply and res.used_fallback is False
    assert res.reasoning_trace is not None
    assert res.reasoning_trace.pipeline == "phase_b_fallback"


@pytest.mark.parametrize(
    "text, strategy, rule",
    [
        # No topic at all.
        ("I had a lovely walk in the park today", "support", "confident_positive_supports"),
        # A topic whose concern (connection) has no concern-day.
        ("I had a great time with my friends today", "support", "confident_positive_supports"),
        # The ambiguous concern's own topic (money).
        ("I paid the rent today and it felt good", "clarify", "ambiguous_concern_clarifies"),
    ],
)
def test_ambiguous_concern_clarifies_only_when_the_message_touches_it(text, strategy, rule):
    # money_worry has 2 concern-days: ambiguous (below min_concern_days).
    res = respond(
        text, classifier=ProbClassifier(JOY),
        evidence_history=_history("money", topic_days=(13, 6)),
    )
    trace = res.reasoning_trace
    assert trace is not None and trace.rule_id == rule and res.strategy == strategy
    assert trace.concern is not None and trace.concern["ambiguous"] is True
    assert trace.concern["concern_available"] is (strategy == "clarify")
    assert res.frame is not None and res.frame.allowed_claims == []  # names no concern


ANSWER = (
    "Exams going badly more than once is discouraging. Looking at what changed "
    "between them can help."
)


@pytest.mark.parametrize(
    "scores, topic, strategy",
    [
        (LOW, None, "clarify"),  # low confidence: the strategy stays clarify
        (SAD, "study", "reflect"),  # a study pattern passes the policy
    ],
)
def test_direct_question_turn_needs_no_closing_question(scores, topic, strategy):
    gw, prompts = _gateway(ANSWER)
    res = respond(
        "Why do my exams keep going badly?", gateway=gw, classifier=ProbClassifier(scores),
        evidence_history=_history(topic) if topic else [],
    )
    assert res.dialogue_act == "discuss" and res.strategy == strategy
    frame = res.frame
    assert frame is not None and frame.must_end_with_question is False
    assert frame.pattern_question is None and res.insights == []
    assert "missing_question" not in validate_reply(ANSWER, "en", frame).violations
    assert len(prompts) == 1 and res.reply == ANSWER and res.used_fallback is False
    assert res.provenance["regenerated"] is False
    # The strategy guidance (clarify: do not guess) still reaches the prompt.
    assert f"Chosen strategy: {strategy} — {_STRATEGY_GUIDE[strategy]}" in prompts[0]
    trace = res.reasoning_trace
    assert trace is not None and bool(trace.patterns) is (topic is not None)
    assert not any(p["surfaced"] for p in trace.patterns)  # can surface later


def test_clarify_turn_without_a_forbidding_act_still_requires_the_question():
    asked = "That sounds hard. What happened with the exams?"
    gw, prompts = _gateway(UNGROUNDED, asked)
    res = respond(STUDY_TEXT, gateway=gw, classifier=ProbClassifier(LOW), evidence_history=[])
    assert res.strategy == "clarify" and res.dialogue_act == "discuss"  # user asked nothing
    assert res.frame is not None and res.frame.must_end_with_question is True
    assert len(prompts) == 2 and "missing_question" in prompts[1]
    assert res.reply == asked and res.used_fallback is False
