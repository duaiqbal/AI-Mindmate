"""Static and DB-backed checks for the Phase C migration (task 3.1)."""

import re
import uuid
from pathlib import Path

import pytest
import sqlglot

MIGRATIONS_DIR = Path(__file__).resolve().parents[2] / "supabase" / "migrations"
MIGRATION = MIGRATIONS_DIR / "20270101000000_phase_c_reasoning.sql"
NEW_TABLES = ["evidence_items", "insight_corrections"]


def _sql() -> str:
    return MIGRATION.read_text(encoding="utf-8")


def test_sorts_after_existing_migrations() -> None:
    names = sorted(p.name for p in MIGRATIONS_DIR.glob("*.sql"))
    # Later migrations (e.g. crisis_resources_public_read) may follow; Phase C
    # must still apply after the migrations it depends on.
    earlier = names[: names.index(MIGRATION.name)]
    assert "20250101000000_init_schema.sql" in earlier
    assert "20261227000000_analyses_provenance.sql" in earlier


def test_parses_as_postgres() -> None:
    assert sqlglot.parse(_sql(), read="postgres")


@pytest.mark.parametrize("table", NEW_TABLES)
def test_rls_enabled_and_four_policies(table: str) -> None:
    sql = _sql().lower()
    assert re.search(rf"alter table public\.{table}\s+enable row level security", sql)
    policies = re.findall(rf"create policy \w+ on public\.{table}\s+for (\w+)", sql)
    assert sorted(policies) == ["delete", "insert", "select", "update"]
    block = re.search(rf"create policy {table}_select.*?;", sql, re.DOTALL)
    assert block and "auth.uid() = user_id" in block.group(0)


@pytest.mark.parametrize("table", NEW_TABLES)
def test_cascades_from_auth_users(table: str) -> None:
    block = re.search(
        rf"create table public\.{table} \((.*?)\n\);", _sql(), re.DOTALL | re.I
    )
    assert block
    assert re.search(
        r"user_id\s+uuid not null references auth\.users \(id\) on delete cascade",
        block.group(1),
        re.I,
    )


def test_evidence_message_fk_cascades_and_has_no_text_column() -> None:
    block = re.search(
        r"create table public\.evidence_items \((.*?)\n\);", _sql(), re.DOTALL | re.I
    )
    assert block
    body = block.group(1).lower()
    assert "references public.messages (id) on delete cascade" in body
    assert not re.search(r"^\s*(content|text|body|message)\s", body, re.M)


def test_reasoning_trace_nullable_and_existing_policies_untouched() -> None:
    low = _sql().lower()
    assert "alter table public.analyses add column reasoning_trace jsonb;" in low
    assert not re.search(r"reasoning_trace jsonb\s+not null", low)
    assert "on public.analyses" not in low


def test_no_invented_phone_numbers() -> None:
    for lit in re.findall(r"'([^']*)'", _sql()):
        assert len(re.sub(r"\D", "", lit)) < 5, lit


def test_migration_applies_and_enforces_rls(pg_dsn, make_user) -> None:
    import psycopg

    a, b = make_user(), make_user()
    with psycopg.connect(pg_dsn, autocommit=True) as conn:
        cur = conn.cursor()
        cur.execute(
            "select data_type, is_nullable from information_schema.columns "
            "where table_name='analyses' and column_name='reasoning_trace'"
        )
        assert cur.fetchone() == ("jsonb", "YES")
        cur.execute(
            "select relname, relrowsecurity from pg_class "
            "where relname = any(%s)",
            (NEW_TABLES,),
        )
        assert dict(cur.fetchall()) == {t: True for t in NEW_TABLES}
        cur.execute(
            "insert into public.insight_corrections(user_id, insight_key, status) "
            "values (%s, 'study:sadness', 'rejected')",
            (a,),
        )
        cur.execute("begin")
        cur.execute("set local role authenticated")
        cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (str(b),))
        cur.execute("select count(*) from public.insight_corrections")
        assert cur.fetchone() == (0,)
        cur.execute("rollback")
    assert isinstance(a, uuid.UUID)
