"""Phase C tasks 3.2/3.3: evidence, corrections and trace.

Every test runs against the in-memory repository and, when an ephemeral
Postgres is available (``pg_dsn``), against ``PostgresRepository`` too, so the
two implementations are held to identical behaviour.
"""

from __future__ import annotations

import uuid
from datetime import date

import pytest

from app.db.postgres import PostgresRepository
from app.db.repository import InMemoryRepository

PROBS = {"joy": 0.0, "sadness": 0.7, "fear_anxiety": 0.1, "anger": 0.1, "neutral": 0.1}


@pytest.fixture(params=["memory", "postgres"])
def env(request):
    """(repo, user_a, user_b) for each backend."""
    if request.param == "memory":
        return InMemoryRepository(), "user-a", "user-b"
    dsn = request.getfixturevalue("pg_dsn")
    make_user = request.getfixturevalue("make_user")
    return PostgresRepository(dsn), str(make_user()), str(make_user())


def _msg(repo, user: str, text: str = "hello there") -> dict:
    conv = repo.get_or_create_conversation(user, None)
    return repo.add_message(user, conv, "user", text, "en")


def _evidence(repo, user, message_id, day=date(2026, 1, 5), **kw):
    args = {
        "day": day,
        "language": "en",
        "topics": ["study"],
        "emotion_probs": PROBS,
        "topic_cues_version": "pattern-topics-0.1.0",
        "model_version": "m1",
    }
    args.update(kw)
    return repo.add_evidence(user, message_id, **args)


def test_evidence_round_trip_and_no_text(env):
    repo, a, _ = env
    m = _msg(repo, a, "my secret exam text")
    row = _evidence(repo, a, m["id"])
    assert row["message_id"] == m["id"]
    assert row["topics"] == ["study"]
    assert "content" not in row and "text" not in row
    got = repo.list_evidence(a)
    assert len(got) == 1
    assert got[0]["day"] == date(2026, 1, 5)
    assert got[0]["emotion_probs"] == PROBS
    assert got[0]["topic_cues_version"] == "pattern-topics-0.1.0"


def test_evidence_requires_own_message(env):
    repo, a, b = env
    m = _msg(repo, a)
    with pytest.raises(LookupError):
        _evidence(repo, b, m["id"])
    with pytest.raises(LookupError):
        _evidence(repo, a, str(uuid.uuid4()))
    with pytest.raises(LookupError):
        _evidence(repo, a, "not-a-uuid")
    assert repo.list_evidence(a) == []


def test_evidence_replaces_on_same_message(env):
    repo, a, _ = env
    m = _msg(repo, a)
    _evidence(repo, a, m["id"], topics=["study"])
    _evidence(repo, a, m["id"], topics=["sleep"], day=date(2026, 1, 6))
    got = repo.list_evidence(a)
    assert len(got) == 1
    assert got[0]["topics"] == ["sleep"]
    assert got[0]["day"] == date(2026, 1, 6)


def test_list_evidence_isolation_since_limit_and_order(env):
    repo, a, b = env
    days = [date(2026, 1, d) for d in (9, 3, 6)]
    for d in days:
        _evidence(repo, a, _msg(repo, a)["id"], day=d)
    _evidence(repo, b, _msg(repo, b)["id"])
    assert [r["day"] for r in repo.list_evidence(a)] == sorted(days)
    assert [r["day"] for r in repo.list_evidence(a, since=date(2026, 1, 6))] == [
        date(2026, 1, 6),
        date(2026, 1, 9),
    ]
    assert [r["day"] for r in repo.list_evidence(a, limit=2)] == [
        date(2026, 1, 6),
        date(2026, 1, 9),
    ]
    assert repo.list_evidence(a, limit=0) == []
    assert len(repo.list_evidence(b)) == 1


def test_null_emotion_distribution_allowed(env):
    repo, a, _ = env
    row = _evidence(repo, a, _msg(repo, a)["id"], emotion_probs=None, model_version=None)
    assert row["emotion_probs"] is None
    assert repo.list_evidence(a)[0]["model_version"] is None


def test_snippets_only_for_owner_messages(env):
    repo, a, b = env
    ma, mb = _msg(repo, a, "from a"), _msg(repo, b, "from b")
    out = repo.list_message_snippets(a, [ma["id"], mb["id"], str(uuid.uuid4()), "junk"])
    assert out == {ma["id"]: "from a"}
    assert repo.list_message_snippets(a, []) == {}


def test_correction_upsert_is_idempotent_and_isolated(env):
    repo, a, b = env
    for _ in range(3):
        row = repo.upsert_insight_correction(a, "study:fear_anxiety", "rejected")
    assert row["insight_key"] == "study:fear_anxiety"
    assert row["status"] == "rejected"
    assert len(repo.list_insight_corrections(a)) == 1
    assert repo.list_insight_corrections(b) == []


def test_analysis_reasoning_trace_default_and_stored(env):
    repo, a, _ = env
    m = _msg(repo, a)
    kw = {
        "emotion_label": "sadness",
        "confidence": 0.7,
        "strategy": "reflect",
        "dialogue_act": None,
        "provenance": {},
    }
    assert repo.add_analysis(a, m["id"], **kw)["reasoning_trace"] is None
    trace = {"rule_id": "x", "patterns": [{"n": 3}]}
    row = repo.add_analysis(a, m["id"], reasoning_trace=trace, **kw)
    assert row["reasoning_trace"] == trace
    assert {x["reasoning_trace"] is None for x in repo.export_all(a)["analyses"]} == {
        True,
        False,
    }


def test_export_and_delete_include_new_data(env):
    repo, a, b = env
    m = _msg(repo, a)
    _evidence(repo, a, m["id"])
    repo.upsert_insight_correction(a, "study:anger", "rejected")
    mb = _msg(repo, b)
    _evidence(repo, b, mb["id"])
    repo.upsert_insight_correction(b, "study:anger", "rejected")

    out = repo.export_all(a)
    assert len(out["evidence_items"]) == 1
    assert len(out["insight_corrections"]) == 1

    # conversation + message + evidence + correction (+ no profile row) = 4
    assert repo.delete_all(a) == 4
    assert repo.list_evidence(a) == []
    assert repo.list_insight_corrections(a) == []
    assert len(repo.list_evidence(b)) == 1
    assert len(repo.list_insight_corrections(b)) == 1
