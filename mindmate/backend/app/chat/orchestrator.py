"""End-to-end chat pipeline.

Order (safety first, LLM last, validator as a guard):
  normalize -> language id -> SAFETY (crisis => fixed response, no LLM)
  -> emotion (uncertain/missing => low confidence) -> nuance tagging
  -> history patterns (hedged questions) -> reasoning gate (YAML)
  -> prompt -> LLM gateway -> output validator.

Phase C runs when the caller passes ``evidence_history`` (the user's stored
evidence): this message becomes an evidence item (S2, no text kept); stored
evidence plus this message give recurrence insights and the mood trend (S3)
and a concern ranking (S4); the extended decision table picks the strategy
(S5); a ReasoningFrame is the only psychology in the prompt; the validator
also checks grounding against the frame. A ReasoningTrace records the
decision without message text. Without ``evidence_history`` the Phase B path
runs unchanged.

Everything degrades safely:
  * emotion model missing  -> confidence 0.0 -> gate picks "clarify"
  * LLM provider missing/fails -> safe template fallback
  * reply violates hard-rules -> replaced by safe template
  * Phase C config missing/invalid -> Phase B prompt with no pattern insight
    (the legacy detector stays off), noted in the trace

A provenance dict (versions) is returned for reproducible logging.
"""

from __future__ import annotations

import logging
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from functools import lru_cache
from typing import Any

from app.chat.acts import ActEngine, ActFeatures, extract_features, load_act_engine
from app.chat.dialogue import (
    DEFAULT_RULES_PATH,
    _has,
    _load_yaml,
    _words,
    build_state,
    is_mood_question,
)
from app.chat.persona import (
    PATTERN_PREFIX,
    PERSONA_VERSION,
    act_forbids_question,
    build_prompt,
)
from app.chat.repetition import is_repetitive
from app.emotion.classifier import EmotionClassifier, ModelNotAvailable, get_classifier
from app.emotion.nuance import tag_nuances
from app.language.identifier import identify
from app.language.normalizer import NORMALIZER_VERSION, normalize
from app.llm.gateway import LlmError, LlmGateway
from app.longitudinal.patterns import PATTERNS_VERSION, Insight, Turn, detect_patterns
from app.longitudinal.trend import TrendResult, classify_trend
from app.reasoning import Decision, PatternPolicy, ReasoningInput, load_engine, load_policy
from app.reasoning.concerns import (
    AlternativesFile,
    ConcernOntology,
    ConcernResult,
    concern_counts,
    load_alternatives_or_none,
    load_concern_ontology_or_none,
    rank_concerns,
)
from app.reasoning.evidence import UNAVAILABLE, EvidenceItem, TopicCues, build_evidence
from app.reasoning.frame import ReasoningFrame, ReasoningTrace, build_frame
from app.reasoning.insights import PatternInsight, detect_pattern_insights
from app.safety.detector import build_fixed_response, check_crisis
from app.safety.models import CrisisResource
from app.validator import validate_or_fallback
from app.validator.output_validator import (
    VALIDATOR_VERSION,
    fallback_template,
    neutral_fallback_template,
    validate_reply,
)
from app.validator.roman_ur_patterns import roman_ur_patterns_loaded

log = logging.getLogger(__name__)

_REGEN_INSTRUCTION = (
    "Your previous draft repeated an earlier question or phrasing, or asked about "
    "mood without the user raising feelings. Write a different reply that follows "
    "all the guidance above."
)

# The message being answered is not stored yet. Its evidence item, and any
# evidence id that points at it, carry this placeholder message id.
CURRENT_MESSAGE_ID = "current"

# Phase C regeneration: what each failed check asks of the next draft.
_REPETITION = "repetition"
_RETRY_FIXES = {
    "ungrounded_claim": "Name a concern only if it is in the allowed list; otherwise name none.",
    "missing_question": "End the reply with exactly one question.",
    "missing_alternative": (
        "Offer at least one of the listed alternative explanations as a possibility."
    ),
    _REPETITION: (
        "Do not repeat an earlier question or phrasing, and do not ask about mood "
        "unless the user raised feelings."
    ),
}


@lru_cache(maxsize=1)
def _act_engine() -> ActEngine:
    return load_act_engine()


def _mentions_feelings(text: str, language: str) -> bool:
    """User used a configured feeling word (list is PENDING HUMAN REVIEW)."""
    rules = _load_yaml(str(DEFAULT_RULES_PATH))
    norm = normalize(text)
    return any(_has(norm, w) for w in _words(rules, "feeling_words", language))


# Only offer a pattern when we are reasonably sure about the strategy: a
# "clarify" turn (unsure what the user feels) should ask, not interpret.
_INSIGHT_STRATEGIES = {"reflect", "support"}


@dataclass(frozen=True)
class ChatResult:
    reply: str
    language: str
    strategy: str
    emotion: str | None
    confidence: float
    is_crisis: bool
    used_fallback: bool
    nuances: list[str] = field(default_factory=list)
    # Phase B: legacy Insight objects. Phase C: PatternInsight objects.
    insights: list[Insight | PatternInsight] = field(default_factory=list)
    provenance: dict = field(default_factory=dict)
    dialogue_act: str | None = None
    # Phase C only; None on the crisis path and without evidence history.
    frame: ReasoningFrame | None = None
    reasoning_trace: ReasoningTrace | None = None
    # This message's evidence (message_id is CURRENT_MESSAGE_ID until stored).
    evidence_item: EvidenceItem | None = None


@dataclass(frozen=True)
class _PhaseCConfig:
    """Versioned Phase C config. A missing part: the Phase B prompt answers, no insight."""

    policy: PatternPolicy | None
    cues: TopicCues
    ontology: ConcernOntology | None
    alternatives: AlternativesFile | None

    def versions(self) -> dict[str, str]:
        return {
            "topic_cues": self.cues.version,
            "pattern_policy": self.policy.version if self.policy else UNAVAILABLE,
            "concerns": self.ontology.version if self.ontology else UNAVAILABLE,
            "alternatives": self.alternatives.version if self.alternatives else UNAVAILABLE,
        }

    def missing(self) -> list[str]:
        return [name for name, version in self.versions().items() if version == UNAVAILABLE]


def _load_phase_c_config() -> _PhaseCConfig:
    """Each loader logs the file name only and returns None/empty on failure."""
    return _PhaseCConfig(
        policy=load_policy(),
        cues=TopicCues.load(),
        ontology=load_concern_ontology_or_none(),
        alternatives=load_alternatives_or_none(),
    )


@dataclass(frozen=True)
class _Analysis:
    """S3 recurrence and S4 concern results over stored evidence + this message."""

    candidates: list[PatternInsight]  # passed the pattern policy; not yet strategy-gated
    concern: ConcernResult
    concern_available: bool  # decision input: this message touches a concern with a day
    concern_ambiguous: bool  # decision input: ambiguous and fewer than two to show


def _analyse(
    items: list[EvidenceItem],
    *,
    current_topics: Collection[str],
    policy: PatternPolicy,
    ontology: ConcernOntology,
    cues: TopicCues,
    thresholds: Mapping[str, float],
    rejected: Collection[str],
) -> _Analysis:
    candidates = detect_pattern_insights(
        items, policy=policy, thresholds=thresholds, rejected_keys=rejected, topics=cues
    )
    counts = concern_counts(items, ontology, thresholds)
    concern = rank_concerns(counts, policy)
    seen = sum(1 for r in concern.ranking if r.count >= 1)
    # Available only when this message's topics belong to a concern that has a
    # concern-day (history plus this message): an unrelated message is never
    # turned into a clarify turn by an ambiguous concern.
    touched = [c.id for c in ontology.concerns if set(c.topics) & set(current_topics)]
    # Ambiguous with two or more candidate concerns: the frame shows the top
    # two together. Ambiguous with fewer: ask (rule ambiguous_concern_clarifies).
    return _Analysis(
        candidates=candidates,
        concern=concern,
        concern_available=any(counts[cid] >= 1 for cid in touched),
        concern_ambiguous=concern.ambiguous and seen < 2,
    )


def _coerce_evidence(rows: Iterable[EvidenceItem | Mapping[str, Any]]) -> list[EvidenceItem]:
    """Typed evidence items; invalid rows are skipped and only counted in the log."""
    items: list[EvidenceItem] = []
    skipped = 0
    for row in rows:
        if isinstance(row, EvidenceItem):
            items.append(row)
            continue
        try:
            items.append(EvidenceItem.model_validate(dict(row)))
        except (TypeError, ValueError):  # pydantic's ValidationError is a ValueError
            skipped += 1
    if skipped:
        log.warning("skipped %d invalid evidence rows", skipped)
    return items


def _roman_ur_loaded() -> bool:
    try:
        return roman_ur_patterns_loaded()
    except ValueError:  # malformed file: nothing loaded (roman_ur validation raises itself)
        return False


def _strict_instruction(problems: Sequence[str]) -> str:
    """Regeneration instruction that names every failed requirement."""
    fixes = " ".join(_RETRY_FIXES[p] for p in problems if p in _RETRY_FIXES)
    return (
        f"Your previous draft failed these checks: {', '.join(problems)}. {fixes} "
        "Write a different reply that follows all the guidance above."
    )


def _build_trace(
    *,
    decision: Decision,
    emotion_probs: dict[str, float] | None,
    analysis: _Analysis | None,
    surfaced: Sequence[PatternInsight],
    trend: TrendResult,
    versions: dict[str, str],
    regenerated: bool,
) -> ReasoningTrace:
    """Numbers, ids, config keys and versions only: never message text."""
    shown = {i.key for i in surfaced}
    patterns: list[dict[str, Any]] = []
    concern: dict[str, Any] | None = None
    if analysis is not None:
        patterns = [
            {
                "key": c.key, "unit": c.unit, "n": c.n, "k": c.k, "n_i": c.n_i, "k_i": c.k_i,
                "topic_days": c.topic_days, "m": c.m, "threshold": c.threshold,
                "pi_primary": c.pi_primary, "pi_jeffreys": c.pi_jeffreys,
                "surfaced": c.key in shown,
            }
            for c in analysis.candidates
        ]
        result = analysis.concern
        concern = {
            "ranking": [
                {
                    "id": r.id, "count": r.count, "mean": r.mean,
                    "ci": list(r.interval) if r.interval is not None else None,
                }
                for r in result.ranking
            ],
            "ambiguous": result.ambiguous,  # the Ambiguity_Flag itself
            "total_days": result.total_days,
            "concern_available": analysis.concern_available,
            "concern_ambiguous": analysis.concern_ambiguous,
        }
    return ReasoningTrace(
        rule_id=decision.matched_rule,
        strategy=decision.strategy,
        emotion_probs=emotion_probs,
        patterns=patterns,
        concern=concern,
        trend=asdict(trend),
        evidence_ids=list(dict.fromkeys(e for i in surfaced for e in i.evidence_ids)),
        roman_ur_patterns_loaded=_roman_ur_loaded(),
        regenerated=regenerated,
        versions=versions,
        pipeline="phase_c" if analysis is not None else "phase_b_fallback",
    )


def respond(
    user_text: str,
    *,
    gateway: LlmGateway | None = None,
    classifier: EmotionClassifier | None = None,
    crisis_resources: list[CrisisResource] | None = None,
    history: list[Turn] | None = None,
    dismissed_insights: set[str] | frozenset[str] = frozenset(),
    recent_turns: list[tuple[str, str]] | None = None,
    recent_acts: list[str] | None = None,
    evidence_history: Sequence[EvidenceItem | Mapping[str, Any]] | None = None,
    rejected_keys: Collection[str] | None = None,
    mood_points: Sequence[Mapping[str, Any] | float] | None = None,
) -> ChatResult:
    """Run one user message through the full pipeline and return a reply.

    Phase C inputs, all optional: ``evidence_history`` holds the user's stored
    evidence (items or repository rows) and switches the Phase C pipeline on;
    ``rejected_keys`` are stored insight corrections (merged with
    ``dismissed_insights``); ``mood_points`` is the daily mood series from
    ``compute_trend``. With ``evidence_history=None`` the Phase B pipeline
    runs unchanged.
    """
    normalized = normalize(user_text)
    lang = identify(user_text)

    provenance = {
        "normalizer_version": NORMALIZER_VERSION,
        "lang_id_version": lang.version,
        "persona_version": PERSONA_VERSION,
    }

    # 1) SAFETY FIRST. On crisis, return a fixed response. The LLM is NOT called.
    crisis = check_crisis(normalized)
    provenance["lexicon_version"] = crisis.lexicon_version
    if crisis.is_crisis:
        reply = build_fixed_response(crisis_resources or [], lang.language)
        return ChatResult(
            reply=reply,
            language=lang.language,
            strategy="crisis_response",
            emotion=None,
            confidence=1.0,
            is_crisis=True,
            used_fallback=False,
            provenance=provenance,
        )

    # 2) Emotion (uncertain or missing model -> low confidence).
    emotion: str | None = None
    confidence = 0.0
    emotion_probs: dict[str, float] | None = None
    model_version: str | None = None
    classifier = classifier or get_classifier()  # long-lived: one ONNX session
    try:
        # RAW text, not `normalized`: the model was evaluated on raw text
        # (docs/eval_reports/emotion_en.md). Lowercasing and stripping
        # punctuation would be train/serve skew. `normalized` stays for
        # safety and nuance matching.
        pred = classifier.predict(user_text, language=lang.language)
        emotion, confidence = pred.label, pred.confidence
        emotion_probs = dict(pred.scores) or None
        model_version = pred.model_version
        provenance["model_version"] = pred.model_version
    except ModelNotAvailable:
        provenance["model_version"] = "model-missing"

    # 2b) Self-discovery nuances (rule-based; gentle possibilities only).
    nuances: list[str] = []
    if emotion is not None:
        nres = tag_nuances(emotion, normalized, lang.language)
        nuances = nres.nuances
        provenance["taxonomy_version"] = nres.taxonomy_version

    engine = load_engine()
    dismissed = set(dismissed_insights) | set(rejected_keys or ())

    # 2c) Phase C: evidence for this message (S2), then recurrence, trend and
    # concerns over the stored evidence plus this message (S3, S4).
    phase_c: _PhaseCConfig | None = None
    evidence_item: EvidenceItem | None = None
    trend: TrendResult | None = None
    analysis: _Analysis | None = None
    if evidence_history is not None:
        phase_c = _load_phase_c_config()
        evidence_item = build_evidence(
            user_text,
            lang.language,
            emotion_probs,
            datetime.now(UTC).date(),
            message_id=CURRENT_MESSAGE_ID,
            cues=phase_c.cues,
            model_version=model_version,
        )
        trend = classify_trend(list(mood_points or []), phase_c.policy)
        missing = phase_c.missing()
        if missing:
            log.warning(
                "phase C config unavailable (%s); Phase B prompt, no insights", ", ".join(missing)
            )
        else:
            assert phase_c.policy is not None and phase_c.ontology is not None
            analysis = _analyse(
                [*_coerce_evidence(evidence_history), evidence_item],
                current_topics=evidence_item.topics,
                policy=phase_c.policy,
                ontology=phase_c.ontology,
                cues=phase_c.cues,
                thresholds=engine.thresholds,
                rejected=dismissed,
            )

    # 3) Reasoning gate (data-driven strategy). Low confidence -> clarify.
    if analysis is not None and trend is not None:
        reasoning_input = ReasoningInput(
            emotion=emotion or "neutral",
            confidence=confidence,
            pattern_available=bool(analysis.candidates),
            concern_available=analysis.concern_available,
            concern_ambiguous=analysis.concern_ambiguous,
            trend=trend.label,
        )
    else:
        reasoning_input = ReasoningInput(emotion=emotion or "neutral", confidence=confidence)
    decision = engine.decide(reasoning_input)
    provenance["rule_table_version"] = decision.rule_table_version
    provenance["threshold_version"] = decision.threshold_version

    # 3b) Patterns (hedged questions, with evidence), only for reflect/support.
    # Phase C uses stored evidence; Phase B scans the conversation, but never
    # when evidence history was given (Requirement 12.2): if Phase C config
    # failed, the reply carries no pattern insight.
    pattern_insights: list[PatternInsight] = []
    legacy_insights: list[Insight] = []
    if decision.strategy in _INSIGHT_STRATEGIES:
        if analysis is not None:
            pattern_insights = list(analysis.candidates)
        elif history and evidence_history is None:
            turns = [*history, Turn(user_text, emotion, lang.language)]
            legacy_insights = detect_patterns(
                turns, language=lang.language, dismissed=dismissed
            )
            provenance["patterns_version"] = PATTERNS_VERSION
    insights: list[Insight | PatternInsight] = [*pattern_insights, *legacy_insights]

    # 3c) Dialogue state + act (data-driven; see dialogue_acts.yaml).
    if recent_turns is None:
        prior = [("user", t.text) for t in (history or [])]
    else:
        prior = list(recent_turns)
    state = build_state([*prior, ("user", user_text)], lang.language)
    features = ActFeatures.from_parts(
        extract_features(user_text, lang.language),
        state,
        strategy=decision.strategy,
        insights_available=bool(insights),
        emotion_known=emotion is not None,
        recent_acts=recent_acts or (),
    )
    act_decision = _act_engine().choose(features)
    provenance["dialogue_act"] = act_decision.act
    provenance["act_rule_id"] = act_decision.rule_id
    provenance["dialogue_rules_version"] = state.rules_version
    provenance["acts_version"] = act_decision.version
    provenance["regenerated"] = False
    previous_assistant = [t for r, t in prior if r == "assistant"]
    feelings_ok = _mentions_feelings(user_text, lang.language)

    # 3d) Phase C: the ReasoningFrame is the only psychology in the prompt.
    # A turn whose act forbids a question (summarize, offer_guidance, discuss
    # answering the user's question) offers no pattern question and needs no
    # closing question; the insight can surface on a later turn.
    frame: ReasoningFrame | None = None
    if analysis is not None and phase_c is not None:
        question_allowed = not act_forbids_question(act_decision.act, user_text, lang.language)
        if not question_allowed:
            pattern_insights, insights = [], []
        frame = build_frame(
            strategy=decision.strategy,
            language=lang.language,
            text=user_text,
            emotion=emotion,
            nuances=nuances,
            insights=pattern_insights,
            concern_result=analysis.concern,
            ontology=phase_c.ontology,
            alternatives=phase_c.alternatives,
            policy=phase_c.policy,
            question_allowed=question_allowed,
        )

    # 4) Build prompt + call the LLM. No gateway/provider -> safe template.
    evidence = [*nuances]
    evidence += [f"{PATTERN_PREFIX}{i.question}" for i in legacy_insights]

    def make_prompt(extra: str | None = None) -> str:
        return build_prompt(
            user_text=user_text,
            language=lang.language,
            strategy=decision.strategy,
            emotion=emotion,
            evidence=evidence,
            recent_turns=prior,
            act=act_decision.act,
            state=state,
            extra_instruction=extra,
            frame=frame,
        )

    def call(prompt: str) -> str:
        assert gateway is not None
        try:
            out = gateway.complete(prompt)
            provenance["llm_model_used"] = gateway.last_model_used
            return out
        except LlmError:
            return ""

    def needs_retry(text: str) -> bool:
        if is_repetitive(text, state, previous_assistant, lang.language):
            return True
        return is_mood_question(text, lang.language) and not feelings_ok

    def safe_template() -> str:
        # No emotion model -> never fall back to the feelings template.
        if emotion is None:
            return neutral_fallback_template(lang.language)
        return fallback_template(lang.language)

    def framed_reply(draft: str) -> tuple[str, bool]:
        """Phase C check of a draft: (reply, used_fallback).

        A hard-rule violation gives the template at once. Grounding failures
        and repetition share ONE regeneration with a stricter instruction
        naming the failed checks; a second failure gives the neutral template.
        """
        result = validate_reply(draft, lang.language, frame)
        provenance["validator_version"] = result.validator_version
        if result.hard_violation:
            return safe_template(), True
        problems = list(result.violations)
        if needs_retry(draft):
            problems.append(_REPETITION)
        if not problems:
            return draft, False
        provenance["regenerated"] = True
        second = call(make_prompt(_strict_instruction(problems)))
        if (
            second
            and validate_reply(second, lang.language, frame).ok
            and not needs_retry(second)
        ):
            return second, False
        return neutral_fallback_template(lang.language), True

    used_fallback = False
    raw_reply = ""
    if gateway is not None:
        provenance["llm_model"] = gateway.model_name
        raw_reply = call(make_prompt())

    # 5) Validate the reply (hard-rules). Violations -> safe template.
    if raw_reply and frame is not None:
        # Phase C: hard rules plus grounding against the frame.
        reply, used_fallback = framed_reply(raw_reply)
    elif raw_reply:
        reply, result = validate_or_fallback(raw_reply, lang.language)
        provenance["validator_version"] = result.validator_version
        if not result.ok:
            used_fallback = True
            reply = safe_template()
        elif needs_retry(reply):
            # Regenerate ONCE; if still repeating/mood-asking, neutral fallback.
            provenance["regenerated"] = True
            second = call(make_prompt(_REGEN_INSTRUCTION))
            reply2 = ""
            ok2 = False
            if second:
                reply2, result2 = validate_or_fallback(second, lang.language)
                ok2 = result2.ok
            if ok2 and not needs_retry(reply2):
                reply = reply2
            else:
                reply = neutral_fallback_template(lang.language)
                used_fallback = True
    else:
        reply = safe_template()
        provenance["validator_version"] = VALIDATOR_VERSION
        used_fallback = True

    # 6) Phase C trace (also written when config failed and Phase B answered).
    trace: ReasoningTrace | None = None
    if phase_c is not None and trend is not None:
        trace = _build_trace(
            decision=decision,
            emotion_probs=emotion_probs,
            analysis=analysis,
            surfaced=pattern_insights,
            trend=trend,
            versions={
                **phase_c.versions(),
                "rule_table": str(decision.rule_table_version),
                "thresholds": str(decision.threshold_version),
                "model": model_version or UNAVAILABLE,
                "lexicon": str(crisis.lexicon_version),
                "validator": str(provenance["validator_version"]),
                "persona": PERSONA_VERSION,
            },
            regenerated=bool(provenance["regenerated"]),
        )

    return ChatResult(
        reply=reply,
        language=lang.language,
        strategy=decision.strategy,
        emotion=emotion,
        confidence=confidence,
        is_crisis=False,
        used_fallback=used_fallback,
        nuances=nuances,
        insights=insights,
        provenance=provenance,
        dialogue_act=act_decision.act,
        frame=frame,
        reasoning_trace=trace,
        evidence_item=evidence_item,
    )
