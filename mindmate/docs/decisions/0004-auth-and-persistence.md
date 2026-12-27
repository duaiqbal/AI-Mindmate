# 0004 - Login, saved data and consent (Phase B)

## Status and date

Accepted for implementation, 2026-12-27 (system clock). Spec: `.kiro/specs/phase-b-auth-persistence/`.

## Context

Verified gaps in the current code:

- `backend/app/api/deps.py: get_current_user_id` raises, so no request has a verified user.
- The repository is in memory, so nothing survives a restart.
- `/v1/chat` is open to anyone.
- Consent exists only as frontend state; the backend never checks it.

The migration `supabase/migrations/20250101000000_init_schema.sql` already defines 9 tables with RLS (`auth.uid() = user_id`), and `backend/tests/test_rls_isolation.py` proves isolation on an ephemeral Postgres.

## Decisions

1. **Token verification.** Verify `Authorization: Bearer <access_token>` against the project JWKS. Accept ES256 and RS256 only; reject HS256. Check signature, `exp`, `aud == "authenticated"`, `iss == <SUPABASE_URL>/auth/v1` and a UUID `sub`. Cache the JWKS (about 10 minutes) and refetch once on an unknown `kid`. Rationale: Supabase recommends asymmetric keys, and the public keys need no shared secret on our side.
2. **RLS-enforced data access.** The backend connects to Postgres with a server-only connection string. Inside each request's transaction it runs `SET LOCAL ROLE authenticated` and sets `request.jwt.claim.sub` and `request.jwt.claims` to the verified user, so RLS applies as for a direct Supabase client. Rationale: this is testable here against real Postgres with the real migration, and the service-role key is never used for user queries.
3. **Service-role key.** Used server-side for one action only: deleting the auth user on account deletion (Admin API), so rows cascade. Never sent to the browser, never logged.
4. **Consent gate.** Chat, mood, memory and trends require a stored, unrevoked consent of type `data_processing`; otherwise HTTP 403 with a clear error code. Export, delete and consent routes work without consent.
5. **Rate limit.** Per-user in-memory sliding window on `/v1/chat`, configurable. It is per process (see Risks).
6. **Development mode.** With `APP_ENV=development` and `AUTH_MODE=dev-anonymous` both set, requests without a token use one fixed development user id and the in-memory repository, so the current frontend keeps working until the frontend task. Any other environment refuses this mode at startup.

## Supabase signing keys (facts relied on)

Source: https://supabase.com/docs/guides/auth/signing-keys (read 2026-12-27; content was rephrased for compliance with licensing restrictions).

- Access tokens are signed with asymmetric signing keys; ES256 is recommended and RS256 is supported.
- Public keys are published at `GET https://<project>.supabase.co/auth/v1/.well-known/jwks.json` and may be cached by clients.
- The legacy shared secret (HS256) is not recommended for production.

## Dependencies

Both new runtime libraries are pinned exactly in `backend/pyproject.toml`. Confirmed on 2026-12-27 with `pip index versions` (latest stable at that date) and by resolving the exact pins with `pip download --no-deps --only-binary=:all:` into a temporary folder on D: (deleted afterwards), which found Windows wheels for CPython 3.12.

| Package | Version | Where | Reason | Confirmed as |
|---|---|---|---|---|
| PyJWT (`crypto` extra) | 2.15.1 | runtime | Verify ES256/RS256 access tokens | pure-Python wheel `py3-none-any` |
| cryptography | 51.0.1 | runtime | Needed by `PyJWT[crypto]`; pinned because every direct dependency is pinned | wheel `cp311-abi3-win_amd64` (works on cp312) |
| psycopg (`binary` extra) | 3.3.8 | runtime | Postgres driver for RLS-scoped queries; same version already used by the tests | `psycopg` `py3-none-any`; `psycopg-binary` 3.3.8 `cp312-win_amd64` |
| pgserver | 0.1.4 | dev | Ephemeral Postgres for the RLS tests, so CI can run them | wheel `cp312-win_amd64` |
| @supabase/supabase-js | 2.121.0 | frontend runtime | Official client for email/password login and session handling in the browser (publishable URL + anon key only) | `npm view @supabase/supabase-js@2.121.0 version` returned `2.121.0`; pinned exactly (no caret) in `frontend/package.json` |

Notes:

- `psycopg` 3.3.11 is newer on PyPI. 3.3.8 is pinned on purpose because the RLS tests already pass with it.
- Transitive packages installed with them: `cffi` 2.1.1 and `pycparser` 3.12 (via `cryptography`). They are not pinned directly.
- `pgserver` does not depend on `psycopg` (it requires `fasteners`, `platformdirs`, `psutil`), so `dev` relies on the runtime `psycopg` pin.
- Installation changed no existing pin (checked with a dry run and a before/after freeze comparison). `pip check` reported no broken requirements.

## Configuration

Names only; values go in `mindmate/backend/.env` and are never committed.

- Backend: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`, `APP_ENV`, `AUTH_MODE`, `CHAT_RATE_LIMIT_PER_MINUTE`.
- Frontend (publishable only): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Owner note on `tech.md`

`tech.md` says the backend "queries with the user's token". Decision 2 applies the same RLS policies using the verified identity from that token, over a direct Postgres connection. If the owner prefers the literal route (PostgREST with the user's token forwarded), the repository task can be swapped without changing the API. Please confirm or request the swap.

## Risks

- The server-only DB connection string can reach any row if the role switch is skipped. Mitigation: every query runs through one helper that sets the role and claims, and the isolation tests go through the repository.
- The rate limit is per process; several workers multiply the allowance.
- Hosted Supabase may differ from the local Postgres used in tests (see UNVERIFIED).
- A cached JWKS delays key rotation by up to the cache time; the one-time refetch on unknown `kid` limits this.

## UNVERIFIED

- Behaviour against a live Supabase project (no project exists yet).
- The exact `auth.uid()` implementation on the hosted project, and that it reads `request.jwt.claim.sub` the way the test setup assumes.
- Admin API delete behaviour (cascade timing, error cases).
- Rate-limit behaviour across multiple processes.

## Next steps

- Tasks 2 to 6 of the spec: JWT verification, `PostgresRepository`, chat gate and persistence, data rights, frontend login.
- The owner creates a free Supabase project, applies the migration, and puts the values in `mindmate/backend/.env` and the frontend env.
