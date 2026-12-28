"""Phase C task 3.4: RLS, cascade and trace round trip on real Postgres.

Isolation is asserted with raw SQL inside an RLS session (role
``authenticated`` + JWT sub claim), not only through the repository.
"""

from __future__ import annotations

from datetime import date

import pytest

psycopg = pytest.importorskip(
    "psycopg",
    reason="psycopg/libpq not loadable in this environment; RLS tests skipped",
)

from app.db.postgres import PostgresRepository  # noqa: E402

PROBS = {"joy": 0.0, "sadness": 0.7, "fear_anxiety": 0.1, "anger": 0.1, "neutral": 0.1}


def _as_user(dsn: str, uid):
    conn = psycopg.connect(dsn)
    cur = conn.cursor()
    cur.execute("set role authenticated")
    cur.execute("select set_config('request.jwt.claim.sub', %s, false)", (str(uid),))
    return conn, cur


def _count(dsn: str, sql: str, *params) -> int:
    with psycopg.connect(dsn, autocommit=True) as conn:
        return conn.execute(sql, params).fetchone()[0]


def _seed(repo: PostgresRepository, user: str) -> dict:
    conv = repo.get_or_create_conversation(user, None)
    msg = repo.add_message(user, conv, "user", "exam stress text", "en")
    ev = repo.add_evidence(
        user,
        msg["id"],
        day=date(2026, 1, 5),
        language="en",
        topics=["study"],
        emotion_probs=PROBS,
        topic_cues_version="pattern-topics-0.1.0",
        model_version="m1",
    )
    corr = repo.upsert_insight_correction(user, "study:fear_anxiety", "rejected")
    return {"message": msg, "evidence": ev, "correction": corr}


def test_user_b_cannot_select_update_or_delete_user_a_rows(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a, b = str(make_user()), str(make_user())
    rows = _seed(repo, a)

    conn, cur = _as_user(pg_dsn, b)
    try:
        for table in ("evidence_items", "insight_corrections"):
            cur.execute(f"select count(*) from public.{table}")  # noqa: S608
            assert cur.fetchone()[0] == 0, table

        cur.execute("update public.evidence_items set topics = '{hacked}'")
        assert cur.rowcount == 0
        cur.execute("update public.insight_corrections set insight_key = 'x:y'")
        assert cur.rowcount == 0
        cur.execute("delete from public.evidence_items")
        assert cur.rowcount == 0
        cur.execute("delete from public.insight_corrections")
        assert cur.rowcount == 0
        conn.commit()

        # B also cannot insert rows owned by A.
        with pytest.raises(psycopg.errors.Error):
            cur.execute(
                "insert into public.insight_corrections(user_id, insight_key, status) "
                "values (%s, 'sleep:anger', 'rejected')",
                (a,),
            )
    finally:
        conn.rollback()
        conn.close()

    # A's rows are untouched.
    assert rows["evidence"]["topics"] == ["study"]
    assert _count(pg_dsn, "select count(*) from evidence_items where user_id = %s", a) == 1
    assert (
        _count(
            pg_dsn,
            "select count(*) from insight_corrections where user_id = %s "
            "and insight_key = 'study:fear_anxiety'",
            a,
        )
        == 1
    )
    assert _count(pg_dsn, "select count(*) from evidence_items where topics = '{hacked}'") == 0


def test_user_a_sees_own_rows_in_rls_session(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a = str(make_user())
    _seed(repo, a)
    conn, cur = _as_user(pg_dsn, a)
    try:
        cur.execute("select count(*) from public.evidence_items")
        assert cur.fetchone()[0] == 1
        cur.execute("select count(*) from public.insight_corrections")
        assert cur.fetchone()[0] == 1
    finally:
        conn.rollback()
        conn.close()


def test_deleting_message_cascades_to_evidence(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a = str(make_user())
    rows = _seed(repo, a)
    mid = rows["message"]["id"]
    assert _count(pg_dsn, "select count(*) from evidence_items where message_id = %s", mid) == 1

    with psycopg.connect(pg_dsn, autocommit=True) as conn:
        conn.execute("delete from public.messages where id = %s", (mid,))

    assert _count(pg_dsn, "select count(*) from evidence_items where message_id = %s", mid) == 0
    assert repo.list_evidence(a) == []
    # Corrections are not tied to a message.
    assert len(repo.list_insight_corrections(a)) == 1


def test_delete_all_removes_new_tables_and_counts(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a, b = str(make_user()), str(make_user())
    _seed(repo, a)
    _seed(repo, b)

    # conversation + message + evidence + correction (no profile row) = 4
    assert repo.delete_all(a) == 4
    assert _count(pg_dsn, "select count(*) from evidence_items where user_id = %s", a) == 0
    assert _count(pg_dsn, "select count(*) from insight_corrections where user_id = %s", a) == 0
    assert _count(pg_dsn, "select count(*) from evidence_items where user_id = %s", b) == 1
    assert _count(pg_dsn, "select count(*) from insight_corrections where user_id = %s", b) == 1


def test_reasoning_trace_round_trips_through_add_analysis_and_export(pg_dsn, make_user):
    repo = PostgresRepository(pg_dsn)
    a = str(make_user())
    msg = _seed(repo, a)["message"]
    trace = {
        "rule_id": "confident_distress_reflects",
        "strategy": "reflect",
        "patterns": [{"key": "study:fear_anxiety", "n": 5, "k": 4, "surfaced": True}],
        "trend": {"label": "not_enough_evidence", "p": 1.0},
        "versions": {"rule_table": "reasoning-rules-0.2.0"},
    }
    row = repo.add_analysis(
        a,
        msg["id"],
        emotion_label="sadness",
        confidence=0.7,
        strategy="reflect",
        dialogue_act=None,
        provenance={},
        reasoning_trace=trace,
    )
    assert row["reasoning_trace"] == trace
    exported = repo.export_all(a)["analyses"]
    assert [r["reasoning_trace"] for r in exported] == [trace]
