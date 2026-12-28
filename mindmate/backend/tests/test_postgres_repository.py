"""PostgresRepository on a real Postgres (pgserver) with the real migration."""

from datetime import UTC, datetime, timedelta

import psycopg
import pytest

from app.api import deps
from app.db.postgres import PostgresRepository
from app.db.repository import InMemoryRepository


@pytest.fixture
def repo(pg_dsn):
    return PostgresRepository(pg_dsn)


@pytest.fixture
def users(make_user):
    return str(make_user()), str(make_user())


def test_moods_with_since(repo, users):
    a, _ = users
    row = repo.add_mood(a, 4, "ok")
    assert set(row) == {"id", "mood", "note", "created_at"}
    assert isinstance(row["id"], str) and row["created_at"].tzinfo is not None
    past = datetime.now(UTC) - timedelta(days=1)
    assert [m["id"] for m in repo.list_moods(a, past)] == [row["id"]]
    assert repo.list_moods(a, datetime.now(UTC) + timedelta(days=1)) == []


def test_memory_crud(repo, users):
    a, _ = users
    item = repo.add_memory(a, "likes walks")
    assert set(item) == {"id", "content", "created_at", "updated_at"}
    assert [m["content"] for m in repo.list_memory(a)] == ["likes walks"]
    updated = repo.update_memory(a, item["id"], "likes long walks")
    assert updated["content"] == "likes long walks"
    assert updated["updated_at"] >= item["updated_at"]
    assert repo.delete_memory(a, item["id"]) is True
    assert repo.delete_memory(a, item["id"]) is False
    assert repo.list_memory(a) == []
    assert repo.update_memory(a, "not-a-uuid", "x") is None


def test_consents_and_export_shape(repo, users):
    a, _ = users
    c = repo.add_consent(a, "data_processing")
    assert set(c) == {"id", "consent_type", "granted_at", "revoked_at"}
    assert c["revoked_at"] is None
    repo.add_mood(a, 3, None)
    repo.add_memory(a, "m")
    data = repo.export_all(a)
    assert set(data) == {
        "user_id", "exported_at", "profile", "consents", "conversations",
        "messages", "analyses", "moods", "memory",
        "evidence_items", "insight_corrections",
    }
    assert data["user_id"] == a
    assert (len(data["moods"]), len(data["memory"]), len(data["consents"])) == (1, 1, 1)
    assert repo.list_consents(a) == data["consents"]


def test_second_user_cannot_touch_first_users_rows(repo, users):
    a, b = users
    item = repo.add_memory(a, "private")
    repo.add_mood(a, 2, "n")
    assert repo.list_memory(b) == []
    assert repo.list_moods(b, datetime.now(UTC) - timedelta(days=1)) == []
    assert repo.update_memory(b, item["id"], "hacked") is None
    assert repo.delete_memory(b, item["id"]) is False
    assert repo.list_memory(a)[0]["content"] == "private"
    assert repo.export_all(b)["memory"] == []


def test_delete_all_only_removes_callers_rows(repo, users):
    a, b = users
    repo.add_memory(a, "a1")
    repo.add_mood(a, 1, None)
    repo.add_consent(a, "x")
    repo.add_memory(b, "b1")
    assert repo.delete_all(b) == 1
    assert len(repo.list_memory(a)) == 1
    assert repo.delete_all(a) == 3
    assert repo.export_all(a)["moods"] == []
    assert repo.delete_all(a) == 0


def test_sql_injection_content_is_plain_text(repo, users, pg_dsn):
    a, _ = users
    evil = "'); DROP TABLE memory_items; --"
    item = repo.add_memory(a, evil)
    assert repo.list_memory(a)[0]["content"] == evil
    assert repo.update_memory(a, item["id"], evil + "x")["content"] == evil + "x"
    note = repo.add_mood(a, 3, evil)
    assert note["note"] == evil
    with psycopg.connect(pg_dsn) as conn:
        assert conn.execute("select to_regclass('public.memory_items')").fetchone()[0]


def test_invalid_user_id_raises(repo):
    with pytest.raises(ValueError):
        repo.list_memory("1; drop table x")
    with pytest.raises(ValueError):
        repo.add_memory("", "x")


def test_role_switch_is_what_enforces_rls(repo, users, pg_dsn):
    a, b = users
    repo.add_memory(a, "a-secret")
    repo.add_memory(b, "b-secret")
    # Superuser without the role switch sees both users' rows ...
    with psycopg.connect(pg_dsn) as conn:
        rows = conn.execute(
            "select content from memory_items where user_id in (%s, %s)", (a, b)
        ).fetchall()
        assert len(rows) == 2
    # ... the repository always switches, so each user sees only their own.
    assert [m["content"] for m in repo.list_memory(a)] == ["a-secret"]
    assert [m["content"] for m in repo.list_memory(b)] == ["b-secret"]


def test_get_repository_selects_backend(pg_dsn, monkeypatch):
    monkeypatch.setenv("SUPABASE_DB_URL", pg_dsn)
    r = deps.get_repository()
    assert isinstance(r, PostgresRepository)
    assert deps.get_repository() is r
    monkeypatch.setenv("SUPABASE_DB_URL", "")
    assert isinstance(deps.get_repository(), InMemoryRepository)


def test_get_repository_refuses_silent_fallback_in_production(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(RuntimeError):
        deps.get_repository()
