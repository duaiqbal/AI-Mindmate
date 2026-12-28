"""Phase C task 3.2: evidence, corrections and trace in the in-memory repository."""

from __future__ import annotations

from datetime import date

import pytest

from app.db.repository import InMemoryRepository

A, B = "user-a", "user-b"
PROBS = {"joy": 0.0, "sadness": 0.7, "fear_anxiety": 0.1, "anger": 0.1, "neutral": 0.1}


def _msg(repo: InMemoryRepository, user: str, text: str = "hello there") -> dict:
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


def test_evidence_round_trip_and_no_text():
    repo = InMemoryRepository()
    m = _msg(repo, A, "my secret exam text")
    row = _evidence(repo, A, m["id"])
    assert row["message_id"] == m["id"]
    assert row["topics"] == ["study"]
    assert "content" not in row and "text" not in row
    got = repo.list_evidence(A)
    assert len(got) == 1
    assert got[0]["day"] == date(2026, 1, 5)
    assert got[0]["emotion_probs"] == PROBS
    assert got[0]["topic_cues_version"] == "pattern-topics-0.1.0"


def test_evidence_requires_own_message():
    repo = InMemoryRepository()
    m = _msg(repo, A)
    with pytest.raises(LookupError):
        _evidence(repo, B, m["id"])


def test_list_evidence_isolation_since_limit_and_order():
    repo = InMemoryRepository()
    days = [date(2026, 1, d) for d in (9, 3, 6)]
    for d in days:
        _evidence(repo, A, _msg(repo, A)["id"], day=d)
    _evidence(repo, B, _msg(repo, B)["id"])
    assert [r["day"] for r in repo.list_evidence(A)] == sorted(days)
    assert [r["day"] for r in repo.list_evidence(A, since=date(2026, 1, 6))] == [
        date(2026, 1, 6),
        date(2026, 1, 9),
    ]
    assert [r["day"] for r in repo.list_evidence(A, limit=2)] == [
        date(2026, 1, 6),
        date(2026, 1, 9),
    ]
    assert len(repo.list_evidence(B)) == 1


def test_null_emotion_distribution_allowed():
    repo = InMemoryRepository()
    row = _evidence(repo, A, _msg(repo, A)["id"], emotion_probs=None, model_version=None)
    assert row["emotion_probs"] is None


def test_snippets_only_for_owner_messages():
    repo = InMemoryRepository()
    ma, mb = _msg(repo, A, "from a"), _msg(repo, B, "from b")
    out = repo.list_message_snippets(A, [ma["id"], mb["id"], "missing"])
    assert out == {ma["id"]: "from a"}
    assert repo.list_message_snippets(A, []) == {}


def test_correction_upsert_is_idempotent_and_isolated():
    repo = InMemoryRepository()
    for _ in range(3):
        row = repo.upsert_insight_correction(A, "study:fear_anxiety", "rejected")
    assert row["insight_key"] == "study:fear_anxiety"
    assert row["status"] == "rejected"
    assert len(repo.list_insight_corrections(A)) == 1
    assert repo.list_insight_corrections(B) == []


def test_analysis_reasoning_trace_default_and_stored():
    repo = InMemoryRepository()
    m = _msg(repo, A)
    kw = {
        "emotion_label": "sadness",
        "confidence": 0.7,
        "strategy": "reflect",
        "dialogue_act": None,
        "provenance": {},
    }
    assert repo.add_analysis(A, m["id"], **kw)["reasoning_trace"] is None
    trace = {"rule_id": "x"}
    row = repo.add_analysis(A, m["id"], reasoning_trace=trace, **kw)
    assert row["reasoning_trace"] == trace
    assert {a["reasoning_trace"] is None for a in repo.export_all(A)["analyses"]} == {
        True,
        False,
    }


def test_export_and_delete_include_new_data():
    repo = InMemoryRepository()
    m = _msg(repo, A)
    _evidence(repo, A, m["id"])
    repo.upsert_insight_correction(A, "study:anger", "rejected")
    mb = _msg(repo, B)
    _evidence(repo, B, mb["id"])
    repo.upsert_insight_correction(B, "study:anger", "rejected")

    out = repo.export_all(A)
    assert len(out["evidence_items"]) == 1
    assert len(out["insight_corrections"]) == 1

    # conversation + message + evidence + correction = 4 rows
    assert repo.delete_all(A) == 4
    assert repo.list_evidence(A) == []
    assert repo.list_insight_corrections(A) == []
    assert len(repo.list_evidence(B)) == 1
    assert len(repo.list_insight_corrections(B)) == 1
