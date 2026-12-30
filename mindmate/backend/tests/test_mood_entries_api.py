"""GET /v1/mood/entries: today's mood logs (UTC day), newest first, own user only."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta

from fastapi.testclient import TestClient

from app.api.deps import get_current_user_id, get_repository
from app.db.repository import InMemoryRepository
from app.main import create_app


def _client(repo, user_id, consent=True):
    if consent:
        repo.add_consent(user_id, "data_processing")
    app = create_app()
    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_current_user_id] = lambda: user_id
    return TestClient(app)


def _row(row_id, created_at, mood=3, note=None):
    return {"id": row_id, "mood": mood, "note": note, "created_at": created_at}


def _midnight():
    return datetime.combine(datetime.now(UTC).date(), time(0), tzinfo=UTC)


def test_returns_only_today_newest_first_with_expected_fields():
    repo = InMemoryRepository()
    start = _midnight()
    repo._moods["u1"].extend(
        [
            _row("yesterday", start - timedelta(minutes=1)),
            _row("first", start, mood=2, note="early"),
            _row("second", start + timedelta(minutes=1), mood=4),
        ]
    )

    r = _client(repo, "u1").get("/v1/mood/entries")

    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"items"}
    assert [i["id"] for i in body["items"]] == ["second", "first"]
    assert set(body["items"][1]) == {"id", "mood", "note", "created_at"}
    assert (body["items"][1]["mood"], body["items"][1]["note"]) == (2, "early")


def test_other_users_entries_are_invisible():
    repo = InMemoryRepository()
    repo._moods["u2"].append(_row("theirs", _midnight() + timedelta(minutes=1)))

    r = _client(repo, "u1").get("/v1/mood/entries")

    assert r.status_code == 200
    assert r.json() == {"items": []}


def test_no_consent_is_403():
    repo = InMemoryRepository()

    r = _client(repo, "u1", consent=False).get("/v1/mood/entries")

    assert r.status_code == 403
