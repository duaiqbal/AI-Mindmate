"""ReasoningFrame: the only psychology content passed to the LLM prompt.

The frame carries the chosen strategy, the user's own (truncated) words,
unconfirmed possible feelings, at most one hedged pattern question with its
evidence ids and alternatives, and the concern terms the reply may mention.
It holds no diagnosis, no condition term and no cause the user did not state.
Crisis never gets a frame.

ReasoningTrace is the JSON stored in analyses.reasoning_trace. It has no
message text.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.reasoning.concerns import (
    AlternativesFile,
    ConcernOntology,
    ConcernResult,
    present_concerns,
)
from app.reasoning.insights import PatternInsight
from app.reasoning.policy import PatternPolicy

FRAME_STRATEGIES = ("clarify", "reflect", "support")
_DEFAULT_OBSERVATION_CHARS = 120
MAX_OBSERVATIONS = 4  # current message + up to 3 evidence snippets


class ReasoningFrame(BaseModel):
    model_config = ConfigDict(extra="forbid")

    strategy: Literal["clarify", "reflect", "support"]
    language: Literal["en", "roman_ur"]
    band: Literal["none", "elevated"] = "none"
    observations: list[str] = Field(default_factory=list)
    possible_feelings: list[str] = Field(default_factory=list)  # unconfirmed
    emotion: str | None = None
    pattern_question: str | None = None
    evidence_ids: list[str] = Field(default_factory=list)
    alternatives: list[str] = Field(default_factory=list)
    allowed_claims: list[str] = Field(default_factory=list)
    must_end_with_question: bool = False


class ReasoningTrace(BaseModel):
    """Audit record of one analysis. Never contains message text."""

    model_config = ConfigDict(extra="forbid")

    rule_id: str
    strategy: str
    emotion_probs: dict[str, float] | None = None
    patterns: list[dict[str, Any]] = Field(default_factory=list)
    concern: dict[str, Any] | None = None
    trend: dict[str, Any] | None = None
    evidence_ids: list[str] = Field(default_factory=list)
    roman_ur_patterns_loaded: bool = False
    regenerated: bool = False
    versions: dict[str, str] = Field(default_factory=dict)
    # "phase_b_fallback": a Phase C config file was missing or invalid, so the
    # Phase B prompt produced the reply, with no pattern insight; its version
    # reads "unavailable".
    pipeline: Literal["phase_c", "phase_b_fallback"] = "phase_c"


def _truncate(text: str, limit: int) -> str:
    flat = " ".join(text.split())
    return flat if len(flat) <= limit else flat[:limit].rstrip()


def _observations(texts: Iterable[str], limit: int) -> list[str]:
    out: list[str] = []
    for t in texts:
        cut = _truncate(t, limit)
        if cut and cut not in out:
            out.append(cut)
        if len(out) >= MAX_OBSERVATIONS:
            break
    return out


def build_frame(
    *,
    strategy: str,
    language: str,
    text: str,
    emotion: str | None = None,
    nuances: Sequence[str] = (),
    insights: Sequence[PatternInsight] = (),
    concern_result: ConcernResult | None = None,
    ontology: ConcernOntology | None = None,
    alternatives: AlternativesFile | None = None,
    policy: PatternPolicy | None = None,
    evidence_snippets: Sequence[str] = (),
    band: Literal["none", "elevated"] = "none",
    question_allowed: bool = True,
) -> ReasoningFrame | None:
    """Assemble the frame, or None for the crisis path.

    A pattern question is offered only for reflect/support and only from the
    first insight. Alternatives accompany a pattern question (for the
    presented concerns); without a pattern they are empty. allowed_claims
    holds the presented concern labels: one when clear, two when ambiguous,
    otherwise none. ``question_allowed=False`` (the turn's dialogue act
    forbids a question) gives no pattern question and no required closing
    question; the strategy is kept.
    """
    if strategy == "crisis_response":
        return None
    lang = language if language in ("en", "roman_ur") else "en"
    limit = policy.observation_max_chars if policy else _DEFAULT_OBSERVATION_CHARS

    offer = question_allowed and strategy in ("reflect", "support")
    insight = insights[0] if insights and offer else None

    claims: list[str] = []
    alt_texts: list[str] = []
    if concern_result is not None and ontology is not None:
        claims = present_concerns(concern_result, ontology, lang)
        if insight is not None and alternatives is not None:
            by_label = {c.labels[lang]: c.id for c in ontology.concerns}
            for label in claims:
                for alt in alternatives.for_concern(by_label[label], lang):
                    if alt.text not in alt_texts:
                        alt_texts.append(alt.text)

    return ReasoningFrame(
        strategy=strategy,  # type: ignore[arg-type]
        language=lang,  # type: ignore[arg-type]
        band=band,
        observations=_observations([text, *evidence_snippets], limit),
        possible_feelings=list(nuances),
        emotion=emotion,
        pattern_question=insight.question if insight else None,
        evidence_ids=list(insight.evidence_ids) if insight else [],
        alternatives=alt_texts,
        allowed_claims=claims,
        must_end_with_question=question_allowed
        and (strategy == "clarify" or insight is not None),
    )
