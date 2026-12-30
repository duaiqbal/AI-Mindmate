"""Chat endpoint: runs the full orchestration pipeline.

The LLM gateway comes from ``get_gateway``. With an OpenRouter API key in the
environment it returns a real gateway; without one it returns None and the
pipeline answers with a safe template. Crisis resources come from the DB once
humans populate it.

Phase C: after the consent gate the route loads the user's stored evidence
(last 90 days, at most 2000 rows), insight corrections and daily mood points,
and passes them to ``respond``. A stored correction and a client-sent
dismissal both suppress an insight. The analysis is stored with its reasoning
trace, and every non-crisis message also stores its evidence item (derived
data, never the message text). If loading fails the request still answers,
without insights.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.api.crisis import CrisisResourceOut
from app.api.deps import get_repository
from app.api.ratelimit import enforce_chat_rate_limit
from app.api.schemas import (
    ChatRequest,
    ChatResponse,
    CrisisOut,
    HistoryTurn,
    InsightOut,
    OpenerRequest,
    OpenerResponse,
)
from app.api.stored_history import StoredWords, load_stored_history, stored_words
from app.chat import respond
from app.chat.opener import choose_opener
from app.chat.orchestrator import CURRENT_MESSAGE_ID, ChatResult
from app.config import DbSettings, LlmSettings
from app.db.repository import Repository
from app.emotion.classifier import EmotionClassifier, get_classifier
from app.llm.chain import make_chain_provider
from app.llm.cloudflare import make_cloudflare_provider
from app.llm.gateway import GatewayConfig, LlmGateway, Provider
from app.llm.openrouter import make_openrouter_provider
from app.longitudinal.patterns import Turn, _snippet
from app.reasoning.evidence import EvidenceItem
from app.reasoning.frame import ReasoningTrace
from app.reasoning.insights import PatternInsight
from app.safety.detector import fixed_response_prefix
from app.safety.models import CrisisResource

log = logging.getLogger(__name__)

router = APIRouter(prefix="/v1", tags=["chat"])

# Stored messages read back per request (same cap as the frontend's history).
STORED_TURNS = 10
# Values allowed by messages.language that the pipeline can produce.
_STORED_LANGUAGES = frozenset({"en", "roman_ur"})


def get_gateway() -> LlmGateway | None:
    """Return the configured LLM gateway, or None (=> safe template fallback).

    Settings are read per request, so adding the key to backend/.env takes
    effect without restarting the server.
    """
    settings = LlmSettings()
    entries: list[tuple[str, Provider, str]] = []
    account, token = settings.cloudflare_account(), settings.cloudflare_token()
    if account and token:
        entries.append(
            (
                "cloudflare",
                make_cloudflare_provider(
                    account_id=account,
                    api_token=token,
                    timeout_seconds=settings.llm_timeout_seconds,
                ),
                settings.cloudflare_llm_model,
            )
        )
    key = settings.api_key()
    if key is not None:
        entries.append(
            (
                "openrouter",
                make_openrouter_provider(
                    api_key=key,
                    base_url=settings.llm_base_url,
                    timeout_seconds=settings.llm_timeout_seconds,
                    fallback_models=settings.fallbacks(),
                ),
                settings.llm_model_name,
            )
        )
    if not entries:
        return None
    # The chain ignores the gateway's model name; it is only a label (the
    # first provider's model). The answering provider is in last_model_used.
    provider = make_chain_provider(entries)
    return LlmGateway(
        GatewayConfig(
            model_name=entries[0][2],
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
        ),
        provider,
    )


_CRISIS_COLUMNS = ("id", "name", "phone", "url", "notes", "country_code", "language")


def _load_crisis_rows(repo: Repository) -> list[dict]:
    """Active crisis resources, or [] if loading fails (the request still answers)."""
    try:
        return [dict(r) for r in repo.list_active_resources()]
    except Exception as exc:
        log.warning("loading crisis resources failed (%s)", type(exc).__name__)
        return []


def _to_crisis_resource(row: Mapping[str, Any]) -> CrisisResource:
    values = {k: row.get(k) for k in _CRISIS_COLUMNS}
    if values["id"] is not None:
        values["id"] = str(values["id"])
    return CrisisResource(**values)


def _to_crisis_out(row: Mapping[str, Any]) -> CrisisResourceOut:
    return CrisisResourceOut(**_to_crisis_resource(row).__dict__)


def split_history(
    turns: Sequence[HistoryTurn],
) -> tuple[list[Turn], list[tuple[str, str]], list[str]]:
    """Split client history into (user turns for pattern detection,
    (role, text) turns for the prompt, acts of earlier assistant replies)."""
    user_turns = [Turn(t.text, t.emotion, t.language) for t in turns if t.role == "user"]
    recent_turns = [(t.role, t.text) for t in turns]
    recent_acts = [t.act for t in turns if t.role == "assistant" and t.act]
    return user_turns, recent_turns, recent_acts


def split_stored(
    turns: Sequence[dict],
) -> tuple[list[Turn], list[tuple[str, str]], list[str]]:
    """Same split as ``split_history`` for turns read from the database."""
    user_turns = [
        Turn(t["text"], t["emotion"], t["language"]) for t in turns if t["role"] == "user"
    ]
    recent_turns = [(t["role"], t["text"]) for t in turns]
    recent_acts = [t["act"] for t in turns if t["role"] == "assistant" and t["act"]]
    return user_turns, recent_turns, recent_acts


def _store_evidence(
    repo: Repository, user_id: str, message_id: str, item: EvidenceItem
) -> str | None:
    """Store this message's evidence item and return its id, or None if the write failed.

    A failed write is logged by class name only and never fails the request: the
    reply and the analysis are still stored, and the missing item only weakens
    later patterns.
    """
    try:
        row = repo.add_evidence(
            user_id,
            message_id,
            day=item.day,
            language=item.language if item.language in _STORED_LANGUAGES else None,
            topics=item.topics,
            emotion_probs=item.emotion_probs,
            topic_cues_version=item.topic_cues_version,
            model_version=item.model_version,
        )
    except Exception as exc:
        log.warning("storing evidence failed (%s)", type(exc).__name__)
        return None
    return str(row["id"])


def _trace_for_storage(trace: ReasoningTrace | None, evidence_id: str | None) -> dict | None:
    """The trace as JSON for ``analyses.reasoning_trace`` (numbers, ids and versions only).

    While the trace is built, this message's evidence is referenced as
    ``CURRENT_MESSAGE_ID``. Once its evidence item is stored, the real id
    replaces the placeholder so the trace points at a stored row.
    """
    if trace is None:
        return None
    data = trace.model_dump(mode="json")
    if evidence_id is not None:
        data["evidence_ids"] = [
            evidence_id if e == CURRENT_MESSAGE_ID else e for e in data["evidence_ids"]
        ]
    return data


def _store_turn(
    repo: Repository,
    user_id: str,
    conversation_id: str | None,
    user_text: str,
    result: ChatResult,
) -> str:
    """Persist the user message, its evidence item and analysis, and the assistant reply.

    Provenance holds versions and model names only (no keys, no message text).
    A crisis reply is the fixed pre-written response, stored as an ordinary
    assistant message with strategy ``crisis_response``; it has no ``llm_model``.
    A crisis result has no evidence item and no trace, so neither is stored.
    The evidence item needs the stored message id, so it is written after the
    message and before the analysis, whose trace refers to it.
    """
    if conversation_id is None:
        conversation_id = repo.get_or_create_conversation(user_id, None)
    assert conversation_id is not None
    language = result.language if result.language in _STORED_LANGUAGES else None
    user_msg = repo.add_message(user_id, conversation_id, "user", user_text, language)
    evidence_id = None
    if result.evidence_item is not None:
        evidence_id = _store_evidence(repo, user_id, user_msg["id"], result.evidence_item)
    repo.add_analysis(
        user_id,
        user_msg["id"],
        emotion_label=result.emotion,
        confidence=result.confidence,
        strategy=result.strategy,
        dialogue_act=result.dialogue_act,
        provenance=result.provenance,
        reasoning_trace=_trace_for_storage(result.reasoning_trace, evidence_id),
    )
    repo.add_message(user_id, conversation_id, "assistant", result.reply, language)
    return conversation_id


def _pattern_evidence(
    insight: PatternInsight, *, message: str, words: Mapping[str, StoredWords]
) -> list[str]:
    """The user's own words behind one Phase C insight, oldest first.

    ``evidence_ids`` are evidence-item ids plus ``CURRENT_MESSAGE_ID`` for the
    message being answered. That message is not stored yet, so its words come
    from the request. An id that cannot be resolved is skipped.
    """
    out: list[str] = []
    for evidence_id in insight.evidence_ids:
        if evidence_id == CURRENT_MESSAGE_ID:
            out.append(_snippet(message))
        elif evidence_id in words:
            out.append(words[evidence_id].snippet)
    return out


def _insights_out(
    repo: Repository,
    user_id: str,
    result: ChatResult,
    message: str,
    evidence_rows: Sequence[Mapping[str, Any]],
) -> list[InsightOut]:
    """Response insights, each with the user's own words as evidence."""
    if not result.insights:
        return []
    patterns = [i for i in result.insights if isinstance(i, PatternInsight)]
    words = stored_words(repo, user_id, patterns, evidence_rows)
    out: list[InsightOut] = []
    for insight in result.insights:
        if isinstance(insight, PatternInsight):
            evidence = _pattern_evidence(insight, message=message, words=words)
        else:
            evidence = list(insight.evidence)
        out.append(InsightOut(key=insight.key, question=insight.question, evidence=evidence))
    return out


@router.post("/chat", response_model=ChatResponse)
def chat(
    body: ChatRequest,
    user_id: str = Depends(enforce_chat_rate_limit),
    repo: Repository = Depends(get_repository),
    gateway: LlmGateway | None = Depends(get_gateway),
    classifier: EmotionClassifier = Depends(get_classifier),
) -> ChatResponse:
    conversation_id = body.conversation_id
    stored: list[dict] = []
    if conversation_id is not None:
        # Unknown and other users' ids look the same: never leak existence.
        if repo.get_or_create_conversation(user_id, conversation_id) is None:
            raise HTTPException(status_code=404, detail="conversation_not_found")
        stored = repo.list_recent_turns(user_id, conversation_id, STORED_TURNS)
    if stored:
        _, recent_turns, recent_acts = split_stored(stored)
    elif DbSettings().app_env == "development":
        _, recent_turns, recent_acts = split_history(body.history)
    else:
        recent_turns, recent_acts = [], []
    # Insights come from stored evidence (Requirement 12.2), so the conversation's
    # turns are not passed as ``history``: that only feeds the legacy detector.
    # When loading fails, the stored corrections are unknown as well and that
    # detector could re-offer an insight the user rejected, so the request answers
    # without insights (Requirement 12.6).
    stored_history = load_stored_history(repo, user_id)
    rejected = set(body.dismissed_insights)
    if stored_history is not None:
        rejected |= stored_history.rejected_keys
    crisis_rows = _load_crisis_rows(repo)
    result = respond(
        body.message,
        gateway=gateway,
        classifier=classifier,
        crisis_resources=[_to_crisis_resource(r) for r in crisis_rows],
        recent_turns=recent_turns,
        recent_acts=recent_acts,
        # A new user has no rows, and [] still selects the Phase C pipeline: the
        # first message gets its evidence item and trace. None (Phase B) only
        # when loading failed.
        evidence_history=stored_history.evidence if stored_history is not None else None,
        rejected_keys=rejected,
        mood_points=stored_history.mood_points if stored_history is not None else None,
    )
    conversation_id = _store_turn(repo, user_id, conversation_id, body.message, result)
    return ChatResponse(
        conversation_id=conversation_id,
        reply=result.reply,
        language=result.language,
        strategy=result.strategy,
        emotion=result.emotion,
        confidence=result.confidence,
        is_crisis=result.is_crisis,
        used_fallback=result.used_fallback,
        nuances=result.nuances,
        insights=_insights_out(
            repo,
            user_id,
            result,
            body.message,
            stored_history.evidence if stored_history is not None else [],
        ),
        dialogue_act=result.dialogue_act,
        crisis=(
            CrisisOut(
                message=fixed_response_prefix(result.language),
                resources=[_to_crisis_out(r) for r in crisis_rows],
            )
            if result.is_crisis
            else None
        ),
    )


@router.post("/chat/opener", response_model=OpenerResponse)
def chat_opener(body: OpenerRequest) -> OpenerResponse:
    """Return a seed conversation opener, or null if the language has none."""
    choice = choose_opener(
        body.language,
        recent_topics=body.recent_topics,
        seed_index=body.seed_index,
    )
    return OpenerResponse(
        opener=choice.text,
        language=body.language,
        seeds_version=choice.version,
        source=choice.source,  # type: ignore[arg-type]
    )
