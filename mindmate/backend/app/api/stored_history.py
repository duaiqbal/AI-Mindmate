"""The user's stored evidence and the words behind an insight.

Shared by ``/v1/chat`` and ``/v1/insights``, so both read the same window of
evidence with the same corrections and show the same words as proof.
``load_trend_points`` is also shared with ``/v1/mood/trends``, so the chat trace and
the mood endpoint label the same mood series.

``load_stored_history`` never raises: any failure is logged by exception class name
only (never message content) and the caller answers without insights
(Requirement 12.6).
"""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

from app.db.repository import Repository
from app.longitudinal import compute_trend
from app.longitudinal.patterns import _snippet
from app.reasoning import PatternPolicy, load_policy
from app.reasoning.insights import PatternInsight

log = logging.getLogger(__name__)

# Stored evidence read back per request for patterns (design: Repository and API).
EVIDENCE_WINDOW_DAYS = 90
EVIDENCE_LIMIT = 2000


@dataclass(frozen=True)
class StoredHistory:
    """What the user's stored data gives the pipeline for one request."""

    evidence: list[dict]  # repository rows, oldest first; empty for a new user
    rejected_keys: frozenset[str]  # insight keys the user said were wrong
    mood_points: list[dict]  # daily mood averages over the trend window


def load_trend_points(
    repo: Repository, user_id: str, policy: PatternPolicy, *, now: datetime | None = None
) -> list[dict]:
    """Daily mood averages over the policy's trend window: the series ``classify_trend`` labels.

    Several logs on one day are one point (their average). Unlike
    ``load_stored_history`` this does not catch: a repository error reaches the caller.
    """
    now = now or datetime.now(UTC)
    moods = repo.list_moods(user_id, now - timedelta(days=policy.mk_window_days))
    return compute_trend(moods, policy.mk_window_days)


def load_stored_history(
    repo: Repository, user_id: str, *, with_moods: bool = True
) -> StoredHistory | None:
    """Load the user's evidence and corrections (and mood points), or None on any failure.

    ``with_moods=False`` skips the mood read for callers that do not need the
    trend; ``mood_points`` is then empty. The exception is logged by class name
    only, and the caller answers without insights.
    """
    now = datetime.now(UTC)
    try:
        evidence = repo.list_evidence(
            user_id,
            since=(now - timedelta(days=EVIDENCE_WINDOW_DAYS)).date(),
            limit=EVIDENCE_LIMIT,
        )
        corrections = repo.list_insight_corrections(user_id)
        mood_points: list[dict] = []
        policy = load_policy() if with_moods else None
        if policy is not None:  # without a policy the trend is not_enough_evidence anyway
            mood_points = load_trend_points(repo, user_id, policy, now=now)
    except Exception as exc:
        log.warning(
            "loading stored history failed (%s); answering without insights", type(exc).__name__
        )
        return None
    return StoredHistory(
        evidence=evidence,
        rejected_keys=frozenset(
            c["insight_key"] for c in corrections if c.get("status") == "rejected"
        ),
        mood_points=mood_points,
    )


def load_snippets(repo: Repository, user_id: str, message_ids: list[str]) -> dict[str, str]:
    """The user's own stored words by message id; empty if none are asked for or on failure."""
    if not message_ids:
        return {}
    try:
        return repo.list_message_snippets(user_id, message_ids)
    except Exception as exc:
        log.warning("loading evidence snippets failed (%s)", type(exc).__name__)
        return {}


@dataclass(frozen=True)
class StoredWords:
    """One of the user's own stored messages, as shown with an insight."""

    day: date
    snippet: str  # whitespace collapsed, shortened


def stored_words(
    repo: Repository,
    user_id: str,
    insights: Sequence[PatternInsight],
    evidence_rows: Sequence[Mapping[str, Any]],
) -> dict[str, StoredWords]:
    """The user's own words behind Phase C insights, by evidence-item id.

    ``PatternInsight.evidence_ids`` are evidence-item ids, not message ids. They
    map to message ids through ``evidence_rows``, and only message ids go to the
    repository: an id that is not a uuid matches nothing, and Postgres drops it
    silently. An id that cannot be resolved is left out of the result, such as
    the placeholder id of a message that is not stored yet.
    """
    row_of = {row["id"]: row for row in evidence_rows}
    asked = dict.fromkeys(e for i in insights for e in i.evidence_ids if e in row_of)
    wanted = dict.fromkeys(row_of[e]["message_id"] for e in asked)
    snippets = load_snippets(repo, user_id, list(wanted))
    return {
        e: StoredWords(day=row_of[e]["day"], snippet=_snippet(snippets[row_of[e]["message_id"]]))
        for e in asked
        if row_of[e]["message_id"] in snippets
    }
