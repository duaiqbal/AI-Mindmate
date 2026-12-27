# Implementation Plan: Phase B (Login, Saved Data, Consent)

## Overview

Replace the in-memory, unauthenticated backend with verified Supabase login, RLS-enforced Postgres storage, a consent gate and a per-user rate limit, then connect the frontend. Read `requirements.md` in this folder first. Work from `D:\MindMate FYP Project`. Drive C: is full: in every shell command set `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:npm_config_cache='D:\mm-dev\npm-cache'; $env:PYTHONDONTWRITEBYTECODE='1'`, run pytest with `--basetemp=D:\mm-dev\pytest-tmp`, and run frontend tools through `node_modules\.bin\*.cmd` (not npx). Multi-line `python -c` is rejected by the shell checker; write helper scripts to `D:\mm-dev\tmp\` and delete them afterwards. Tests never call the network or any LLM. Do not commit or push.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 1, "tasks": ["1"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5"] },
    { "id": 6, "tasks": ["6"] }
  ]
}
```

## Tasks

- [x] 1. Dependencies and decision record 0004
  - Pin and install into `mindmate/backend/.venv` only: `PyJWT` with the `crypto` extra (ES256/RS256 verification) and make `psycopg[binary]` a runtime dependency (it is already installed at 3.3.8 for tests; pin that exact version). Confirm each version on PyPI for Windows CPython 3.12 (`pip index versions`, `pip download --no-deps --only-binary=:all:` into a temp folder on D:, then delete it). Add them to `backend/pyproject.toml` `dependencies` with one-line reasons, and add `pgserver==0.1.4` to the `dev` extra (used by the RLS tests; reason: ephemeral Postgres for tests), so CI can run those tests.
  - Write `mindmate/docs/decisions/0004-auth-and-persistence.md` with the six design decisions in requirements.md, the Supabase signing-keys facts with the official link, the pinned versions and how they were confirmed, the owner note about `tech.md` wording, and what is UNVERIFIED (live Supabase behaviour until the owner creates a project).
  - Verification: `pip show` for each package; full backend pytest (baseline 299 passed); `ruff check --no-cache .`.
  - Requirements: PB1

- [x] 2. JWT verification and current user
  - Add `mindmate/backend/app/auth/` with `jwt.py`: a `JwksVerifier(supabase_url, *, http=None, cache_seconds=600)` that fetches `<supabase_url>/auth/v1/.well-known/jwks.json` with httpx, caches it, refetches once on an unknown `kid`, and verifies ES256 and RS256 tokens with PyJWT (algorithms pinned per key, HS256 and `none` rejected), checking `exp`, `aud == "authenticated"`, `iss == <supabase_url>/auth/v1`, and that `sub` is a UUID. Return a small `VerifiedUser(user_id, email)` dataclass; never log tokens.
  - Replace `backend/app/api/deps.py: get_current_user_id` with a FastAPI dependency that reads `Authorization: Bearer`, verifies it, and returns the user id; HTTP 401 with `WWW-Authenticate: Bearer` on any failure. Implement the explicit development mode from requirements.md (refused unless `APP_ENV=development` and `AUTH_MODE=dev-anonymous`).
  - Add settings for `AUTH_MODE` and reuse `SUPABASE_URL`; settings must not require secrets at import time (keep `/health` working without secrets).
  - Tests (`tests/test_auth_jwt.py`): generate an EC P-256 key and an RSA key in the test, serve the JWKS through `httpx.MockTransport`; valid ES256 and RS256 tokens pass; expired, wrong `aud`, wrong `iss`, unknown `kid` (with one refetch), tampered signature, HS256 and `alg: none` tokens fail with 401; missing header fails; dev mode works only with both settings; JWKS cache avoids refetching on every request.
  - Verification: full backend pytest and ruff.
  - Requirements: PB2

- [x] 3. Postgres repository with RLS context
  - Add `mindmate/backend/app/db/postgres.py: PostgresRepository(dsn)` implementing every method of the existing `Repository` protocol (`add_mood`, `list_moods`, `add_memory`, `list_memory`, `update_memory`, `delete_memory`, `add_consent`, `list_consents`, `export_all`, `delete_all`). Each call opens a transaction, runs `SET LOCAL ROLE authenticated`, sets `request.jwt.claim.sub` and `request.jwt.claims` (JSON with `sub` and `role`) with `set_config(..., true)`, and uses parameterised SQL only. Return the same dict shapes as `InMemoryRepository`.
  - Wire `get_repository()` to use `PostgresRepository` when `SUPABASE_DB_URL` is set, otherwise the in-memory repository (development only; log a startup warning without secrets).
  - Tests (`tests/test_postgres_repository.py`) on pgserver with the real migration and the auth shim from `tests/conftest.py`: every method works for one user; a second user cannot read, update or delete the first user's rows through the repository; `delete_all` removes only the caller's rows; SQL injection attempts in content are stored as plain text.
  - Verification: full backend pytest (RLS tests included) and ruff.
  - Requirements: PB3

- [x] 4. Chat persistence, consent gate, rate limit
  - Add repository methods (protocol + both implementations) to create or reuse a conversation, append user and assistant messages, store an analysis row per user message (emotion label, confidence, strategy, lexicon, threshold, rule-table and model versions; put dialogue act and the full provenance dictionary in a new nullable `analyses.provenance jsonb` column via a NEW migration file with its RLS unchanged), and read the last N turns for a conversation.
  - `/v1/chat` requires a verified user (or dev mode); accepts an optional `conversation_id`; when the server has stored turns it uses them instead of client-sent history (client history still accepted in dev mode); stores the turn after the reply; returns `conversation_id`.
  - Consent gate as in requirements.md (HTTP 403, error code `consent_required`) for chat, mood, memory and trends.
  - Per-user sliding-window rate limit on `/v1/chat` (settings `CHAT_RATE_LIMIT_PER_MINUTE`, default 20); HTTP 429 with `Retry-After`.
  - Never store crisis-path replies as LLM output; mark them with strategy `crisis_response` as today.
  - Tests: unauthenticated chat 401; no consent 403; with consent, two turns are stored and the second request uses server-side history; rate limit returns 429; analyses rows contain the versions and no API keys; migration static test updated for the new column.
  - Verification: full backend pytest and ruff.
  - Requirements: PB4

- [x] 5. Data rights through the database and Admin API
  - `GET /v1/export` returns the caller's profile, consents, conversations, messages, analyses, mood logs and memory items from Postgres (JSON, ISO dates).
  - `DELETE /v1/account` calls the Supabase Admin API `DELETE <SUPABASE_URL>/auth/v1/admin/users/<user_id>` with the service-role key (server-only) so all rows cascade; in dev mode it deletes the in-memory data. Never log the key.
  - Tests: export contains only the caller's rows; delete calls the Admin API once with the right URL (mocked transport), then the user's rows are gone on pgserver (simulate the cascade by deleting from the shim's `auth.users`); failures return 502 without leaking details.
  - Verification: full backend pytest and ruff.
  - Requirements: PB5

- [ ] 6. Frontend login and real API wiring
  - Add `@supabase/supabase-js` (exact version confirmed on npm, with a one-line reason in decision 0004) using `npm install --save-exact` with the npm cache on D:. Login and sign-up screen (email and password), session handling, logout; attach `Authorization: Bearer` in `src/api/client.ts`; consent screen calls `POST /v1/consent` and is skipped when consent exists; chat keeps `conversation_id`; mood, memory, dashboard, export (real file download) and delete (with confirmation) use the real API; MSW handlers updated so tests cover both logged-in and logged-out states.
  - Tests (Vitest + MSW): logged-out user sees login; token is sent; consent stored once; 401 returns to login; delete asks for confirmation.
  - Verification: `node_modules\.bin\vitest.cmd run`, `node_modules\.bin\eslint.cmd --no-cache .`, `node_modules\.bin\tsc.cmd -p tsconfig.app.json --noEmit`.
  - Requirements: PB6

## Notes

- Live Supabase verification happens after the owner creates a free Supabase project and adds `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_DB_URL` to `backend/.env`, and `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` to `frontend/.env.local`. Until then everything is verified locally with generated keys and pgserver.