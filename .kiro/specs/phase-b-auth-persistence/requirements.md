# Phase B: Login, Saved Data, Consent - Requirements

Source of truth: `mindmate/docs/MINDMATE_MASTER_PLAN.md` (sections 7, 10, 12) and `mindmate/docs/defense/MindMate_AI_Implementation_Roadmap.md` (step 4). This phase closes the largest verified gap: `backend/app/api/deps.py: get_current_user_id` raises, the repository is in memory, `/v1/chat` is open, and consent is only frontend state.

## Verified facts this design relies on
- Supabase Auth signs access tokens with asymmetric signing keys (ES256 recommended, RS256 supported); public keys are published at `GET https://<project>.supabase.co/auth/v1/.well-known/jwks.json` and may be cached; the legacy shared secret (HS256) is "not recommended for production" (https://supabase.com/docs/guides/auth/signing-keys, read 2026-12-27).
- The migration `supabase/migrations/20250101000000_init_schema.sql` defines 9 tables with RLS on all (`auth.uid() = user_id`), cascading from `auth.users`. `backend/tests/test_rls_isolation.py` already proves isolation on an ephemeral Postgres (pgserver) by `set role authenticated` plus `set_config('request.jwt.claim.sub', <uuid>)`.
- `pgserver 0.1.4` and `psycopg 3.3.8` are installed in the backend venv but only used by tests today.

## Design decisions (recorded in decision 0004)
1. **Token verification:** verify `Authorization: Bearer <access_token>` against the project JWKS (ES256 and RS256 only; HS256 rejected), with checks for signature, `exp`, `aud == "authenticated"`, `iss == <SUPABASE_URL>/auth/v1`, and a UUID `sub`. Cache the JWKS (for example 10 minutes) and refetch once on an unknown `kid`.
2. **RLS-enforced data access:** the backend connects to Postgres with a server-only connection string and, inside each request's transaction, runs `SET LOCAL ROLE authenticated` and sets `request.jwt.claim.sub` and `request.jwt.claims` to the verified user. RLS then applies exactly as for a direct Supabase client. Rationale: it is tested here against real Postgres with the real migration, and the service-role key is never used for user queries. Note for the owner: `tech.md` says "queries with the user's token"; this design enforces the same RLS policies with the verified identity of that token. If the owner prefers the literal PostgREST route, task 3 can be swapped without changing the API.
3. **Service-role key:** used only server-side for one action, deleting the auth user on account deletion (Supabase Admin API). Never sent to the browser, never logged.
4. **Consent gate:** chat, mood, memory and trends require a stored, unrevoked consent of type `data_processing`; otherwise HTTP 403 with a clear error code. Export, delete and consent routes stay available without consent.
5. **Rate limit:** a per-user in-memory sliding window on `/v1/chat` (configurable; single-process limitation documented).
6. **Development mode:** with `APP_ENV=development` and `AUTH_MODE=dev-anonymous` explicitly set, requests without a token use one fixed development user id and the in-memory repository, so the current frontend keeps working until task 6. Any other environment refuses that mode at startup.

## Hard rules
- Secrets only in `mindmate/backend/.env`: new names `SUPABASE_DB_URL` (server-only Postgres connection string), plus the existing `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Names (no values) in `.env.example`. The frontend only ever gets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable).
- Never log tokens, keys or message text. No new dependency without a one-line reason in decision 0004; pin exact versions.
- Tests never call the network: generate signing keys in tests, serve JWKS through `httpx.MockTransport`, and use pgserver for Postgres.
- The safety package still never imports `app.llm`; the crisis path is unchanged.

## Requirements
- **PB1** Dependencies and decision record 0004.
- **PB2** JWT verification and `get_current_user_id` returning the verified user id; 401 for missing, malformed, expired, wrong-audience, wrong-issuer, unknown-key or HS256 tokens.
- **PB3** `PostgresRepository` implementing the existing `Repository` protocol with per-request RLS context; cross-user isolation proven through the repository on pgserver.
- **PB4** `/v1/chat` requires a verified user; conversations, messages (user and assistant) and analyses (emotion, confidence, strategy, version fields, dialogue act and provenance) are stored; consent gate; per-user rate limit; recent turns read server-side for logged-in users.
- **PB5** Data rights: export from the database; `DELETE /v1/account` deletes the auth user through the Admin API so rows cascade; tests with a mocked Admin API.
- **PB6** Frontend login with supabase-js (pinned), Bearer token on every API call, consent stored through `/v1/consent`, logout, and the existing screens wired to the real API instead of mocks where the backend now supports them.