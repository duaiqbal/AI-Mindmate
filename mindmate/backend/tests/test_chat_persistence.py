"""Phase B task 4: chat persistence, consent gate and rate limit (PB4).

Runs against the in-memory repository, and (for storage and isolation) against
PostgresRepository on an ephemeral Postgres with the real migrations.
"""

from __future__ import annotations

import json
import re
import uuid

import pytest
from fastapi.testclient import TestClient

from app.api import ratelimit
from app.api.chat import get_gateway
from app.api.deps import CONSENT_TYPE, get_current_user_id, get_repository
from app.api.ratelimit import SlidingWindowLimiter
from app.config import RateLimitSettings
from app.db.postgres import PostgresRepository
from app.db.repository import InMemoryRepository
from app.language.normalizer import normalize
from app.llm.gateway import GatewayConfig, LlmGateway
from app.main import create_app
from app.safety.detector import build_fixed_response
from app.safety.models import CrisisLexiconEntry

USER_A = str(uuid.uuid4())
USER_B = str(uuid.uuid4())

FIRST = "My zebra marker day was long and I feel tired"
CONFLICT = "conflicting client history marker"

KEY_LIKE = re.compile(r"sk-or-|Bearer|[A-Za-z0-9_-]{40,}")


class Capture:
    """Stub LLM provider that records every prompt."""

    def __init__(self) -> None:
        self.prompts: list[str] = []

    def __call__(self, model: str, prompt: str) -> str:
        self.prompts.append(prompt)
        return "That sounds like a long day. What part of it stayed with you?"

    def gateway(self) -> LlmGateway:
        return LlmGateway(GatewayConfig(model_name="test-model"), self)


def make_client(repo, user_id: str | None, capture: Capture | None = None) -> TestClient:
    app = create_app()
    app.dependency_overrides[get_repository] = lambda: repo
    if user_id is not None:
        app.dependency_overrides[get_current_user_id] = lambda: user_id
    if capture is not None:
        gw = capture.gateway()
        app.dependency_overrides[get_gateway] = lambda: gw
    return TestClient(app)


def consent(repo, user_id: str) -> None:
    repo.add_consent(user_id, CONSENT_TYPE)


# --- auth + consent gate -----------------------------------------------------


def test_unauthenticated_chat_is_401():
    repo = InMemoryRepository()
    r = make_client(repo, None).post("/v1/chat", json={"message": "hi"})
    assert r.status_code == 401


def test_no_consent_is_403_on_chat_mood_memory_and_trends():
    c = make_client(InMemoryRepository(), USER_A)
    calls = [
        c.post("/v1/chat", json={"message": "hi"}),
        c.post("/v1/mood", json={"mood": 3}),
        c.get("/v1/mood/trends"),
        c.get("/v1/memory"),
        c.post("/v1/memory", json={"content": "x"}),
    ]
    for r in calls:
        assert r.status_code == 403
        assert r.json() == {"detail": "consent_required"}


def test_consent_routes_export_and_delete_stay_open_without_consent():
    c = make_client(InMemoryRepository(), USER_A)
    assert c.get("/v1/consent").status_code == 200
    assert c.get("/v1/export").status_code == 200
    assert c.delete("/v1/account").status_code == 204


def test_with_consent_chat_is_200_and_returns_conversation_id():
    repo = InMemoryRepository()
    consent(repo, USER_A)
    r = make_client(repo, USER_A, Capture()).post("/v1/chat", json={"message": "hi"})
    assert r.status_code == 200
    assert uuid.UUID(r.json()["conversation_id"])


def test_revoked_consent_is_not_consent():
    repo = InMemoryRepository()
    row = repo.add_consent(USER_A, CONSENT_TYPE)
    row["revoked_at"] = row["granted_at"]
    assert repo.has_consent(USER_A, CONSENT_TYPE) is False
    r = make_client(repo, USER_A).post("/v1/chat", json={"message": "hi"})
    assert r.status_code == 403


# --- storage + server-side history (run on both repositories) ----------------


@pytest.fixture(params=["memory", "postgres"])
def backend(request):
    """(repo, user_a, user_b) on in-memory and on Postgres with RLS."""
    if request.param == "memory":
        return InMemoryRepository(), USER_A, USER_B
    dsn = request.getfixturevalue("pg_dsn")
    make_user = request.getfixturevalue("make_user")
    return PostgresRepository(dsn), str(make_user()), str(make_user())


def _turns(repo, user, conversation_id):
    return repo.list_recent_turns(user, conversation_id, 50)


def test_two_turns_are_stored_and_second_uses_server_history(backend):
    repo, a, _ = backend
    consent(repo, a)
    cap = Capture()
    c = make_client(repo, a, cap)

    r1 = c.post("/v1/chat", json={"message": FIRST})
    assert r1.status_code == 200
    cid = r1.json()["conversation_id"]

    r2 = c.post(
        "/v1/chat",
        json={
            "message": "It keeps coming back",
            "conversation_id": cid,
            "history": [{"role": "assistant", "text": CONFLICT}],
        },
    )
    assert r2.status_code == 200
    assert r2.json()["conversation_id"] == cid

    second_prompt = cap.prompts[-1]
    assert "zebra marker" in second_prompt  # stored first turn is used
    assert CONFLICT not in second_prompt  # client history is ignored

    turns = _turns(repo, a, cid)
    assert [t["role"] for t in turns] == ["user", "assistant", "user", "assistant"]
    assert turns[0]["text"] == FIRST
    assert turns[1]["text"] == r1.json()["reply"]
    assert turns[2]["text"] == "It keeps coming back"
    # the act of the first reply comes from the first user message's analysis
    assert turns[1]["act"] == r1.json()["dialogue_act"]


def test_analysis_rows_have_versions_and_no_secrets(backend):
    repo, a, _ = backend
    consent(repo, a)
    cap = Capture()
    c = make_client(repo, a, cap)
    cid = c.post("/v1/chat", json={"message": FIRST}).json()["conversation_id"]
    c.post("/v1/chat", json={"message": "Second zebra line", "conversation_id": cid})

    rows = _analysis_rows(repo, a)
    assert len(rows) == 2  # one per user message
    for row in rows:
        assert row["strategy"]
        assert row["dialogue_act"]
        for name in (
            "lexicon_version",
            "threshold_version",
            "rule_table_version",
            "model_version",
        ):
            assert row[name], name
        prov = row["provenance"]
        assert prov["rule_table_version"] == row["rule_table_version"]
        assert prov["dialogue_act"] == row["dialogue_act"]
        assert prov["llm_model"] == "test-model"
        blob = json.dumps(prov)
        assert not KEY_LIKE.search(blob)
        assert "zebra" not in blob and "tired" not in blob  # no message text


def _analysis_rows(repo, user) -> list[dict]:
    if isinstance(repo, InMemoryRepository):
        return list(repo._analyses[user])
    import psycopg
    from psycopg.rows import dict_row

    with psycopg.connect(repo._dsn, row_factory=dict_row) as conn:
        cur = conn.execute(
            "select * from analyses where user_id = %s order by created_at", (user,)
        )
        return cur.fetchall()


def test_foreign_or_random_conversation_id_is_404(backend):
    repo, a, b = backend
    consent(repo, a)
    consent(repo, b)
    cid = make_client(repo, a, Capture()).post(
        "/v1/chat", json={"message": FIRST}
    ).json()["conversation_id"]

    cb = make_client(repo, b, Capture())
    for bad in (cid, str(uuid.uuid4()), "not-a-uuid"):
        r = cb.post("/v1/chat", json={"message": "hi", "conversation_id": bad})
        assert r.status_code == 404
        assert r.json() == {"detail": "conversation_not_found"}
    assert _turns(repo, b, cid) == []  # B reads nothing of A's
    assert len(_turns(repo, a, cid)) == 2  # and A's data is untouched


def test_repository_refuses_cross_user_writes(backend):
    repo, a, b = backend
    cid = repo.get_or_create_conversation(a, None)
    msg = repo.add_message(a, cid, "user", "private", "en")
    assert repo.get_or_create_conversation(b, cid) is None
    with pytest.raises(LookupError):
        repo.add_message(b, cid, "user", "intrusion", "en")
    with pytest.raises(LookupError):
        repo.add_analysis(
            b,
            msg["id"],
            emotion_label=None,
            confidence=None,
            strategy="x",
            dialogue_act=None,
            provenance={},
        )
    assert [t["text"] for t in _turns(repo, a, cid)] == ["private"]
    assert _analysis_rows(repo, b) == []


def test_recent_turns_are_capped_to_the_last_n(backend):
    repo, a, _ = backend
    cid = repo.get_or_create_conversation(a, None)
    for i in range(6):
        repo.add_message(a, cid, "user" if i % 2 == 0 else "assistant", f"m{i}", "en")
    assert [t["text"] for t in repo.list_recent_turns(a, cid, 3)] == ["m3", "m4", "m5"]


# --- crisis path ----------------------------------------------------------------


def test_crisis_reply_is_fixed_not_llm_and_stored_as_crisis_response(
    monkeypatch, backend
):
    phrase = normalize("zz-test-crisis-phrase")
    entry = CrisisLexiconEntry(phrase=phrase, language="en", severity="high")
    monkeypatch.setattr(
        "app.safety.detector.load_crisis_lexicon",
        lambda: ([entry], "test-fixture-lexicon-v1"),
    )
    repo, a, _ = backend
    consent(repo, a)
    cap = Capture()
    r = make_client(repo, a, cap).post(
        "/v1/chat", json={"message": "zz-test-crisis-phrase"}
    )
    assert r.status_code == 200
    body = r.json()
    assert body["strategy"] == "crisis_response" and body["is_crisis"] is True
    assert cap.prompts == []  # the LLM was never called
    fixed = build_fixed_response([], "en")
    assert body["reply"] == fixed

    turns = _turns(repo, a, body["conversation_id"])
    assert turns[1]["role"] == "assistant" and turns[1]["text"] == fixed
    (row,) = _analysis_rows(repo, a)
    assert row["strategy"] == "crisis_response"
    assert row["lexicon_version"] == "test-fixture-lexicon-v1"
    assert "llm_model" not in row["provenance"]


# --- rate limit --------------------------------------------------------------------


def test_limiter_window_and_retry_after():
    now = [100.0]
    lim = SlidingWindowLimiter(2, 60.0, clock=lambda: now[0])
    assert lim.check("u") == 0
    now[0] += 10
    assert lim.check("u") == 0
    now[0] += 10
    assert lim.check("u") == 40  # oldest hit leaves the window in 40 s
    assert lim.check("other") == 0  # keyed per user
    now[0] += 40
    assert lim.check("u") == 0


def test_limiter_rejects_limit_below_one():
    with pytest.raises(ValueError):
        SlidingWindowLimiter(0)
    with pytest.raises(ValueError):
        RateLimitSettings(chat_rate_limit_per_minute=0)


def test_chat_rate_limit_429_with_retry_after_then_recovers(monkeypatch):
    monkeypatch.setenv("CHAT_RATE_LIMIT_PER_MINUTE", "2")
    now = [1000.0]
    monkeypatch.setattr(ratelimit, "_clock", lambda: now[0])
    repo = InMemoryRepository()
    consent(repo, USER_A)
    c = make_client(repo, USER_A, Capture())
    assert c.post("/v1/chat", json={"message": "one"}).status_code == 200
    assert c.post("/v1/chat", json={"message": "two"}).status_code == 200
    r = c.post("/v1/chat", json={"message": "three"})
    assert r.status_code == 429
    assert r.json() == {"detail": "rate_limited"}
    assert int(r.headers["Retry-After"]) >= 1
    # another user is not affected
    consent(repo, USER_B)
    assert make_client(repo, USER_B, Capture()).post(
        "/v1/chat", json={"message": "hi"}
    ).status_code == 200
    now[0] += 61
    assert c.post("/v1/chat", json={"message": "four"}).status_code == 200


def test_rate_limit_default_is_20(monkeypatch):
    monkeypatch.delenv("CHAT_RATE_LIMIT_PER_MINUTE", raising=False)
    assert RateLimitSettings(_env_file=None).chat_rate_limit_per_minute == 20


def test_denied_requests_do_not_use_the_quota(monkeypatch):
    monkeypatch.setenv("CHAT_RATE_LIMIT_PER_MINUTE", "1")
    repo = InMemoryRepository()
    c = make_client(repo, USER_A, Capture())
    assert c.post("/v1/chat", json={"message": "x"}).status_code == 403
    consent(repo, USER_A)
    assert c.post("/v1/chat", json={"message": "x"}).status_code == 200


def test_opener_stays_unauthenticated():
    r = make_client(InMemoryRepository(), None).post(
        "/v1/chat/opener", json={"language": "en"}
    )
    assert r.status_code == 200
