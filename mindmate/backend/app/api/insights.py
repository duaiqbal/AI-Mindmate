"""Insight endpoints (Requirement 11): what MindMate noticed, and "that's not right".

``GET /v1/insights`` recomputes the insights from the user's stored evidence on
every call. Nothing is cached, so a correction takes effect at once and the list
matches what ``/v1/chat`` offers (same policy, same corrections, same evidence
window). Each insight carries the user's own words behind it: the day and a short
snippet of the message. An insight whose words cannot be shown is left out,
because an insight is only offered together with its evidence. If anything the
list needs cannot be loaded, the list is empty instead of a 500, and only the
exception class name is logged.

``POST /v1/insights/{key}/correction`` stores that the user said an insight is
not right. No reason is asked for or stored, and repeating it changes nothing.
The key must be ``<topic>:<emotion>`` with a configured topic and a difficult
emotion, otherwise 422.

Both routes sit behind the consent gate and read and write only the caller's rows.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_repository, require_consent
from app.api.schemas import (
    InsightCorrectionRequest,
    InsightCorrectionResponse,
    InsightDetailOut,
    InsightEvidenceOut,
    InsightListResponse,
    InsightPiOut,
)
from app.api.stored_history import StoredWords, load_stored_history, stored_words
from app.db.repository import Repository
from app.longitudinal.patterns import DIFFICULT
from app.reasoning import load_engine, load_policy
from app.reasoning.evidence import UNAVAILABLE, TopicCues, coerce_evidence
from app.reasoning.insights import PatternInsight, detect_pattern_insights

log = logging.getLogger(__name__)

router = APIRouter(prefix="/v1", tags=["insights"])


def _load_thresholds() -> Mapping[str, float] | None:
    """The decision thresholds (``clarify`` is the Emotion_Day confidence floor), or None."""
    try:
        return load_engine().thresholds
    except Exception as exc:  # a broken rules file must not turn a read into a 500
        log.warning("loading thresholds failed (%s)", type(exc).__name__)
        return None


def _detail(insight: PatternInsight, words: Mapping[str, StoredWords]) -> InsightDetailOut | None:
    """The insight with its evidence, or None when none of its words can be shown."""
    evidence = [
        InsightEvidenceOut(day=words[e].day, snippet=words[e].snippet)
        for e in insight.evidence_ids
        if e in words
    ]
    if not evidence:
        return None
    return InsightDetailOut(
        key=insight.key,
        topic=insight.topic,
        emotion=insight.emotion,
        question=insight.question,
        pi=InsightPiOut(primary=insight.pi_primary, jeffreys=insight.pi_jeffreys),
        n_topic_days=insight.topic_days or 0,  # always set for a detected insight
        evidence=evidence,
    )


@router.get("/insights", response_model=InsightListResponse)
def list_insights(
    user_id: str = Depends(require_consent),
    repo: Repository = Depends(get_repository),
) -> InsightListResponse:
    """The insights currently offered for the user, each with the user's own words."""
    policy = load_policy()  # None when missing or invalid; the loader logs the file name
    empty = InsightListResponse(
        insights=[], policy_version=policy.version if policy is not None else UNAVAILABLE
    )
    thresholds = _load_thresholds()
    if policy is None or thresholds is None:
        return empty
    history = load_stored_history(repo, user_id, with_moods=False)
    if history is None:
        return empty
    found = detect_pattern_insights(
        coerce_evidence(history.evidence),
        policy=policy,
        thresholds=thresholds,
        rejected_keys=history.rejected_keys,
        topics=TopicCues.load(),
    )
    words = stored_words(repo, user_id, found, history.evidence)
    details: list[InsightDetailOut] = []
    for insight in found:
        detail = _detail(insight, words)
        if detail is not None:
            details.append(detail)
    return InsightListResponse(insights=details, policy_version=empty.policy_version)


def _is_known_key(key: str) -> bool:
    """``<topic>:<emotion>`` with a configured topic and a difficult emotion."""
    topic, colon, emotion = key.partition(":")
    return bool(colon) and emotion in DIFFICULT and topic in TopicCues.load().topic_keys


@router.post("/insights/{key}/correction", response_model=InsightCorrectionResponse)
def correct_insight(
    key: str,
    body: InsightCorrectionRequest | None = None,
    user_id: str = Depends(require_consent),
    repo: Repository = Depends(get_repository),
) -> InsightCorrectionResponse:
    """Record "that's not right" for an insight key. Idempotent; no reason needed."""
    if not _is_known_key(key):
        # The key is untrusted input, so it is not echoed back.
        raise HTTPException(status_code=422, detail="unknown_insight_key")
    status = body.status if body is not None else "rejected"
    row = repo.upsert_insight_correction(user_id, key, status)
    return InsightCorrectionResponse(key=row["insight_key"], status=row["status"])
