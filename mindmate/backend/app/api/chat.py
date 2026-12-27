"""Chat endpoint: runs the full orchestration pipeline.

The LLM gateway comes from ``get_gateway``. With an OpenRouter API key in the
environment it returns a real gateway; without one it returns None and the
pipeline answers with a safe template. Crisis resources come from the DB once
humans populate it.
"""

from __future__ import annotations

from collections.abc import Sequence

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_repository
from app.api.ratelimit import enforce_chat_rate_limit
from app.api.schemas import (
    ChatRequest,
    ChatResponse,
    HistoryTurn,
    InsightOut,
    OpenerRequest,
    OpenerResponse,
)
from app.chat import respond
from app.chat.opener import choose_opener
from app.chat.orchestrator import ChatResult
from app.config import DbSettings, LlmSettings
from app.db.repository import Repository
from app.emotion.classifier import EmotionClassifier, get_classifier
from app.llm.chain import make_chain_provider
from app.llm.cloudflare import make_cloudflare_provider
from app.llm.gateway import GatewayConfig, LlmGateway, Provider
from app.llm.openrouter import make_openrouter_provider
from app.longitudinal.patterns import Turn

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


def _store_turn(
    repo: Repository,
    user_id: str,
    conversation_id: str | None,
    user_text: str,
    result: ChatResult,
) -> str:
    """Persist the user message, its analysis and the assistant reply.

    Provenance holds versions and model names only (no keys, no message text).
    A crisis reply is the fixed pre-written response, stored as an ordinary
    assistant message with strategy ``crisis_response``; it has no ``llm_model``.
    """
    if conversation_id is None:
        conversation_id = repo.get_or_create_conversation(user_id, None)
    assert conversation_id is not None
    language = result.language if result.language in _STORED_LANGUAGES else None
    user_msg = repo.add_message(user_id, conversation_id, "user", user_text, language)
    repo.add_analysis(
        user_id,
        user_msg["id"],
        emotion_label=result.emotion,
        confidence=result.confidence,
        strategy=result.strategy,
        dialogue_act=result.dialogue_act,
        provenance=result.provenance,
    )
    repo.add_message(user_id, conversation_id, "assistant", result.reply, language)
    return conversation_id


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
        user_turns, recent_turns, recent_acts = split_stored(stored)
    elif DbSettings().app_env == "development":
        user_turns, recent_turns, recent_acts = split_history(body.history)
    else:
        user_turns, recent_turns, recent_acts = [], [], []
    result = respond(
        body.message,
        gateway=gateway,
        classifier=classifier,
        history=user_turns,
        recent_turns=recent_turns,
        recent_acts=recent_acts,
        dismissed_insights=set(body.dismissed_insights),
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
        insights=[
            InsightOut(key=i.key, question=i.question, evidence=i.evidence)
            for i in result.insights
        ],
        dialogue_act=result.dialogue_act,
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
