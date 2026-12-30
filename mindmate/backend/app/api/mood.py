"""Mood endpoints: log a mood, read a simple trend."""

from __future__ import annotations

from dataclasses import asdict
from datetime import UTC, datetime, time, timedelta

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_repository, require_consent
from app.api.schemas import (
    MoodCreate,
    MoodEntry,
    MoodEntryList,
    MoodTrends,
    TrendResultOut,
)
from app.api.stored_history import load_trend_points
from app.db.repository import Repository
from app.longitudinal import compute_trend
from app.longitudinal.trend import classify_trend
from app.reasoning import load_policy
from app.reasoning.evidence import UNAVAILABLE

router = APIRouter(prefix="/v1", tags=["mood"])


@router.post("/mood", response_model=MoodEntry, status_code=201)
def create_mood(
    body: MoodCreate,
    user_id: str = Depends(require_consent),
    repo: Repository = Depends(get_repository),
) -> MoodEntry:
    row = repo.add_mood(user_id, body.mood, body.note)
    return MoodEntry(**row)


@router.get("/mood/entries", response_model=MoodEntryList)
def mood_entries(
    user_id: str = Depends(require_consent),
    repo: Repository = Depends(get_repository),
) -> MoodEntryList:
    """Today's logs (UTC day, the day rule the trend uses), newest first."""
    now = datetime.now(UTC)
    start = datetime.combine(now.date(), time(0), tzinfo=UTC)
    rows = sorted(repo.list_moods(user_id, start), key=lambda m: m["created_at"], reverse=True)
    return MoodEntryList(items=[MoodEntry(**row) for row in rows])


@router.get("/mood/trends", response_model=MoodTrends)
def mood_trends(
    window_days: int = Query(default=7, ge=1, le=90),
    user_id: str = Depends(require_consent),
    repo: Repository = Depends(get_repository),
) -> MoodTrends:
    now = datetime.now(UTC)
    moods = repo.list_moods(user_id, now - timedelta(days=window_days))
    points = compute_trend(moods, window_days)
    return MoodTrends(
        window_days=window_days, points=points, trend=_mood_trend(repo, user_id, now)
    )


def _mood_trend(repo: Repository, user_id: str, now: datetime) -> TrendResultOut:
    """The Mann-Kendall label over the policy's own window, whatever ``window_days`` is.

    Without a usable policy the label is ``not_enough_evidence`` and the version
    ``unavailable`` (Requirement 3.2), the same as the trace and ``/v1/insights``.
    """
    policy = load_policy()  # None when missing or invalid; the loader logs the file name
    if policy is None:
        return TrendResultOut(**asdict(classify_trend([], None)), policy_version=UNAVAILABLE)
    points = load_trend_points(repo, user_id, policy, now=now)
    return TrendResultOut(
        **asdict(classify_trend(points, policy)),
        policy_version=policy.version,
        min_n=policy.mk_min_n,
        alpha=policy.mk_alpha,
        window_days=policy.mk_window_days,
    )
