"""Data rights on both repositories, plus the Supabase Admin API deletion flow."""

import json
import uuid
from datetime import datetime

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from app.api.data_rights import get_admin_http, get_admin_settings
from app.api.deps import get_current_user_id, get_repository
from app.auth.admin import AdminApiError, delete_auth_user
from app.config import AdminSettings
from app.db.postgres import PostgresRepository
from app.db.repository import InMemoryRepository
from app.main import create_app

URL = "https://proj.supabase.co"
KEY = "service-role-SECRET-key-123"
EXPORT_TABLES = ("consents", "conversations", "messages", "analyses", "mood_logs", "memory_items")


def _populate(repo, uid: str) -> None:
    repo.add_consent(uid, "data_processing")
    repo.add_mood(uid, 4, "ok")
    repo.add_memory(uid, "likes tea")
    cid = repo.get_or_create_conversation(uid, None)
    m = repo.add_message(uid, cid, "user", "hello", "en")
    repo.add_message(uid, cid, "assistant", "hi", "en")
    repo.add_analysis(
        uid,
        m["id"],
        emotion_label="neutral",
        confidence=0.9,
        strategy="reflect",
        dialogue_act="ask",
        provenance={"model_version": "m1", "lexicon_version": "l1"},
    )


def _client(repo, user_id, admin=None, http=None) -> TestClient:
    app = create_app()
    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_current_user_id] = lambda: user_id
    if admin is not None:
        app.dependency_overrides[get_admin_settings] = lambda: admin
    app.dependency_overrides[get_admin_http] = lambda: http
    return TestClient(app)


def _admin(**kw) -> AdminSettings:
    base = {"app_env": "production", "supabase_url": URL, "supabase_service_role_key": KEY}
    base.update(kw)
    return AdminSettings(_env_file=None, **base)


# --- in-memory ---


def test_in_memory_export_and_delete_cover_chat_data():
    repo = InMemoryRepository()
    a, b = str(uuid.uuid4()), str(uuid.uuid4())
    _populate(repo, a)
    _populate(repo, b)
    c = _client(repo, a)
    body = c.get("/v1/export").json()
    assert body["user_id"] == a
    assert body["profile"] is None
    datetime.fromisoformat(body["exported_at"])
    for key, n in [("consents", 1), ("conversations", 1), ("messages", 2),
                   ("analyses", 1), ("moods", 1), ("memory", 1)]:
        assert len(body[key]) == n, key
    assert isinstance(body["analyses"][0]["provenance"], dict)
    assert {m["id"] for m in body["messages"]}.isdisjoint(
        {m["id"] for m in repo.export_all(b)["messages"]}
    )

    assert c.delete("/v1/account").status_code == 204  # dev mode, no admin settings
    gone = repo.export_all(a)
    for key in ("consents", "conversations", "messages", "analyses", "moods", "memory"):
        assert gone[key] == [], key
    assert len(repo.export_all(b)["messages"]) == 2


def test_export_and_delete_work_without_consent():
    repo = InMemoryRepository()
    c = _client(repo, str(uuid.uuid4()))
    assert c.get("/v1/export").status_code == 200
    assert c.delete("/v1/account").status_code == 204


# --- Postgres ---


def _count(dsn, table, uid, col="user_id"):
    with psycopg.connect(dsn) as conn:
        return conn.execute(
            f"select count(*) from {table} where {col} = %s", (uid,)
        ).fetchone()[0]


def test_postgres_export_only_callers_rows_and_cascade(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a, b = str(make_user()), str(make_user())
    for uid in (a, b):
        _populate(repo, uid)
        with psycopg.connect(pg_dsn, autocommit=True) as conn:
            conn.execute("insert into profiles (id, display_name) values (%s, 'n')", (uid,))
            conn.execute(
                "insert into audit_log (user_id, event_type) values (%s, 'x')", (uid,)
            )

    body = repo.export_all(a)
    assert body["user_id"] == a
    assert body["profile"]["id"] == a
    assert isinstance(body["analyses"][0]["provenance"], dict)
    keys = {"consents": "consents", "conversations": "conversations",
            "messages": "messages", "analyses": "analyses",
            "moods": "mood_logs", "memory": "memory_items"}
    for key, table in keys.items():
        assert len(body[key]) == _count(pg_dsn, table, a) > 0, key
    own_ids = {r["id"] for r in body["messages"]}
    assert own_ids.isdisjoint({r["id"] for r in repo.export_all(b)["messages"]})

    # HTTP response is JSON with ISO dates.
    c = _client(repo, a)
    resp = c.get("/v1/export")
    assert resp.status_code == 200
    datetime.fromisoformat(resp.json()["moods"][0]["created_at"])

    # Admin API (mock) succeeds; simulate the cascade in the auth.users shim.
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        with psycopg.connect(pg_dsn, autocommit=True) as conn:
            conn.execute("delete from auth.users where id = %s", (a,))
        return httpx.Response(204)

    http = httpx.Client(transport=httpx.MockTransport(handler))
    c = _client(repo, a, admin=_admin(), http=http)
    assert c.delete("/v1/account").status_code == 204
    assert len(calls) == 1
    for table in (*EXPORT_TABLES, "audit_log"):
        assert _count(pg_dsn, table, a) == 0, table
    assert _count(pg_dsn, "profiles", a, "id") == 0
    for table in (*EXPORT_TABLES, "audit_log"):
        assert _count(pg_dsn, table, b) > 0, table
    assert _count(pg_dsn, "profiles", b, "id") == 1


# --- Admin API ---


def _mock(status=204, raises=None, calls=None):
    def handler(request: httpx.Request) -> httpx.Response:
        if calls is not None:
            calls.append(request)
        if raises:
            raise raises
        return httpx.Response(status, text=f"body with {KEY}")

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_admin_delete_sends_one_request_with_both_headers():
    uid = str(uuid.uuid4())
    calls: list[httpx.Request] = []
    delete_auth_user(uid, supabase_url=URL + "/", service_role_key=KEY,
                     http=_mock(204, calls=calls))
    assert len(calls) == 1
    req = calls[0]
    assert req.method == "DELETE"
    assert str(req.url) == f"{URL}/auth/v1/admin/users/{uid}"
    assert req.headers["authorization"] == f"Bearer {KEY}"
    assert req.headers["apikey"] == KEY


@pytest.mark.parametrize("status", [200, 204, 404])
def test_admin_delete_success_statuses(status):
    delete_auth_user(str(uuid.uuid4()), supabase_url=URL, service_role_key=KEY,
                     http=_mock(status))


def test_admin_delete_rejects_non_uuid_without_request():
    calls: list = []
    with pytest.raises(AdminApiError):
        delete_auth_user("../x", supabase_url=URL, service_role_key=KEY,
                         http=_mock(calls=calls))
    assert calls == []


@pytest.mark.parametrize(
    "mock",
    [_mock(500), _mock(raises=httpx.ConnectTimeout(f"timeout {KEY}"))],
    ids=["500", "timeout"],
)
def test_route_returns_502_without_leaking(mock):
    repo = InMemoryRepository()
    uid = str(uuid.uuid4())
    _populate(repo, uid)
    c = _client(repo, uid, admin=_admin(), http=mock)
    resp = c.delete("/v1/account")
    assert resp.status_code == 502
    assert resp.json() == {"detail": "account_deletion_failed"}
    assert KEY not in resp.text
    assert len(repo.export_all(uid)["moods"]) == 1  # not claimed as deleted


@pytest.mark.parametrize(
    "mock",
    [_mock(500), _mock(raises=httpx.ConnectTimeout(f"timeout {KEY}"))],
    ids=["500", "timeout"],
)
def test_exception_text_excludes_key(mock):
    with pytest.raises(AdminApiError) as info:
        delete_auth_user(str(uuid.uuid4()), supabase_url=URL, service_role_key=KEY, http=mock)
    assert KEY not in str(info.value)
    assert KEY not in repr(_admin())


def test_route_calls_admin_once_and_returns_204():
    repo = InMemoryRepository()
    uid = str(uuid.uuid4())
    _populate(repo, uid)
    calls: list = []
    c = _client(repo, uid, admin=_admin(), http=_mock(204, calls=calls))
    assert c.delete("/v1/account").status_code == 204
    assert len(calls) == 1
    assert repo.export_all(uid)["messages"] == []


@pytest.mark.parametrize("missing", ["supabase_url", "supabase_service_role_key"])
def test_missing_admin_config_outside_development_is_503(missing):
    repo = InMemoryRepository()
    uid = str(uuid.uuid4())
    _populate(repo, uid)
    c = _client(repo, uid, admin=_admin(**{missing: None}))
    resp = c.delete("/v1/account")
    assert resp.status_code == 503
    assert resp.json() == {"detail": "account_deletion_not_configured"}
    assert len(repo.export_all(uid)["moods"]) == 1


def test_dev_mode_without_admin_settings_deletes_in_memory_data():
    repo = InMemoryRepository()
    uid = str(uuid.uuid4())
    _populate(repo, uid)
    c = _client(repo, uid, admin=_admin(app_env="development", supabase_url=None,
                                        supabase_service_role_key=None))
    assert c.delete("/v1/account").status_code == 204
    assert repo.export_all(uid)["moods"] == []


def test_export_json_is_serialisable():
    repo = InMemoryRepository()
    uid = str(uuid.uuid4())
    _populate(repo, uid)
    json.loads(_client(repo, uid).get("/v1/export").text)
