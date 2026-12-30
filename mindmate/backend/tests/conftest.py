"""Shared pytest fixtures.

Provides an ephemeral Postgres (via pgserver) with the Supabase `auth` shim and
the real migration applied, so RLS behaviour can be tested without a live
Supabase project. If pgserver is not installed, DB-backed tests are skipped.
"""

import shutil
import uuid
from pathlib import Path

import pytest

try:
    import pgserver  # type: ignore
    import psycopg  # type: ignore

    HAS_PG = True
except Exception:  # pragma: no cover - environment-dependent
    HAS_PG = False

BACKEND = Path(__file__).resolve().parent.parent
MIGRATIONS = sorted((BACKEND.parent / "supabase" / "migrations").glob("*.sql"))

AUTH_SHIM = """
create schema if not exists auth;
create table if not exists auth.users (
    id uuid primary key default gen_random_uuid()
);
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
do $$ begin
  if not exists (select from pg_roles where rolname='authenticated') then
    create role authenticated;
  end if;
  -- Supabase also has an `anon` role; crisis_resources_public_read grants to it.
  if not exists (select from pg_roles where rolname='anon') then
    create role anon;
  end if;
end $$;
"""

GRANTS = (
    "grant usage on schema public to authenticated; "
    "grant select, insert, update, delete on all tables "
    "in schema public to authenticated;"
)


@pytest.fixture(scope="session")
def pg_dsn():
    """Start an ephemeral Postgres, apply shim + migration, yield its DSN."""
    if not HAS_PG:
        pytest.skip("pgserver/psycopg not installed; DB-backed tests skipped")

    data_dir = BACKEND / ".pg_test"
    if data_dir.exists():
        shutil.rmtree(data_dir, ignore_errors=True)
    db = pgserver.get_server(str(data_dir))
    try:
        dsn = db.get_uri()
        with psycopg.connect(dsn, autocommit=True) as conn:
            cur = conn.cursor()
            cur.execute(AUTH_SHIM)
            for migration in MIGRATIONS:  # name order = apply order
                cur.execute(migration.read_text(encoding="utf-8"))
            cur.execute(GRANTS)
        yield dsn
    finally:
        db.cleanup()
        shutil.rmtree(data_dir, ignore_errors=True)


@pytest.fixture
def make_user(pg_dsn):
    """Factory: create an auth user and return its uuid."""
    import psycopg

    created: list[uuid.UUID] = []

    def _make() -> uuid.UUID:
        uid = uuid.uuid4()
        with psycopg.connect(pg_dsn, autocommit=True) as conn:
            conn.cursor().execute("insert into auth.users(id) values (%s)", (uid,))
        created.append(uid)
        return uid

    return _make

@pytest.fixture(autouse=True)
def _no_real_llm(monkeypatch):
    """Never call the real LLM from tests, even if backend/.env has a key.

    An empty env var overrides the .env file; LlmSettings treats it as unset.
    """
    monkeypatch.setenv("OPENROUTER_API_KEY", "")
    monkeypatch.setenv("CLOUDFLARE_ACCOUNT_ID", "")
    monkeypatch.setenv("CLOUDFLARE_API_TOKEN", "")


@pytest.fixture(autouse=True)
def _isolated_auth_env(monkeypatch):
    """Auth settings never come from the developer's real backend/.env."""
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_DB_URL", "")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "")
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("AUTH_MODE", "jwt")


@pytest.fixture(autouse=True)
def _fresh_rate_limiter():
    from app.api import ratelimit

    ratelimit.reset_limiter()
    yield
    ratelimit.reset_limiter()


@pytest.fixture
def consented_dev_user(monkeypatch):
    """Requests without a token act as the dev user, who has given consent.

    For tests of /v1/chat (and friends) that are not about auth: they keep
    calling the endpoint without a header. Uses a fresh in-memory repo so
    nothing leaks between tests. Returns that repo.
    """
    from app.api import deps
    from app.auth import DEV_USER_ID
    from app.config import AuthSettings
    from app.db.repository import InMemoryRepository

    repo = InMemoryRepository()
    repo.add_consent(DEV_USER_ID, deps.CONSENT_TYPE)
    monkeypatch.setattr(deps, "_default_repo", repo)
    dev = AuthSettings(_env_file=None, app_env="development", auth_mode="dev-anonymous")
    monkeypatch.setattr(deps, "_cached_auth_settings", lambda: dev)
    return repo


@pytest.fixture
def no_model_classifier(tmp_path):
    """A classifier whose export/models dirs do not exist: always ModelNotAvailable.

    Tests that check missing-model behaviour must use this, never rely on whether
    ml/export/ happens to be populated on the developer's disk.
    """
    from app.emotion.classifier import EmotionClassifier

    missing = tmp_path / "no-artifacts"
    return EmotionClassifier(export_dir=missing, models_dir=missing)


@pytest.fixture(autouse=True)
def _default_classifier_has_no_model(monkeypatch, no_model_classifier):
    """Unless a test injects its own classifier, the shared one has no model.

    Keeps unrelated tests independent of local artifacts (and fast: no ONNX load).
    Real-inference tests build their own EmotionClassifier().
    """
    import app.emotion.classifier as clf_mod

    monkeypatch.setattr(clf_mod, "_shared", no_model_classifier)
