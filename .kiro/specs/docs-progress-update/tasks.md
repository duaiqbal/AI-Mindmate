# Implementation Plan: Docs Progress Update

## Overview

One task updates the defense docs and the master plan to match the code, git history, and fresh test runs. Documentation only.

## Tasks

- [x] 1. Update defense docs and master plan to reflect Phase B and recomputed progress
  - Environment first: `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:npm_config_cache='D:\mm-dev\npm-cache'; $env:PYTHONDONTWRITEBYTECODE='1'`. C: is full. Never use npx, never start dev servers, do not commit, write nothing to C:.
  - Verify facts before writing: confirm commits 85cff6c, acde7a0, e43a2c4, 1d94318, 7050cb6, 6ecea69 with `git log`. Read `backend/app/auth/jwt.py` (JWKS, ES256/RS256 only, HS256 rejected), `backend/app/db/postgres.py` (`SET LOCAL ROLE authenticated`, `request.jwt.claim.sub`), consent gate (403 `consent_required`), rate limit (`CHAT_RATE_LIMIT_PER_MINUTE` default 20), export and delete via Supabase Admin API, frontend login and consent, `APP_ENV=development` with `AUTH_MODE=dev-anonymous`. Confirm `docs/decisions/0004*` and `0005*` exist. Search the backend for memory tier code before claiming anything about section 7 of the master plan.
  - Run tests and use the real numbers: backend `mindmate\backend\.venv\Scripts\python.exe -m pytest -q --basetemp=D:\mm-dev\pytest-tmp` from `mindmate/backend` (last known 383 passed). Frontend `node_modules\.bin\vitest.cmd run` from `mindmate/frontend` (last known 48 passed).
  - Edit `mindmate/docs/defense/MindMate_AI_Master_Technical_Documentation.md`: section 2.5 table (recompute with unchanged weights, show per-row arithmetic and total, label as estimate, one-line justification per changed row; "Login, persistence, memory tiers" gets a justified figure below 100% if memory tiers are not built; "Database schema and RLS" becomes wired; frontend percentage rises), section 4.7 (auth no longer "Today: none"), section 5.3 (/v1/chat now authenticated, consent-gated, rate limited), roadmap table row 4 Phase B, schema and RLS status, frontend percentage.
  - Edit `mindmate/docs/defense/MindMate_AI_Implementation_Roadmap.md`: line 3 status (fresh test count, commit hash from `git log -1`, new estimate), Step 4 Phase B as done with commits, progress table with the same figures as the master doc. Mention commit 6ecea69 and decisions 0004 and 0005.
  - Edit `MindMate_AI_Viva_Question_Bank.md` and `MindMate_AI_Architecture_Diagrams.md` only where they state auth, persistence, rate limit, or consent as missing, or the old percentage.
  - Edit `mindmate/docs/MINDMATE_MASTER_PLAN.md`: mark Phase B done; state section 7 prerequisite (persistence) done and memory tiers built or not built per the code check.
  - List still-not-done items only if confirmed: live Supabase test, Cloudflare live check, Roman Urdu emotion model, crisis content, Phase C reasoning, deployment, evaluation and ablation. Mark unconfirmed items UNVERIFIED.
  - Keep structure and tone, no em-dash chains, leave Roman Urdu content unchanged, edit no other files.
  - Verify: grep the defense docs for `about 52%`, `52%`, and `Today: none`; recompute the 2.5 table sum; confirm doc test counts equal the fresh run; `git status` shows only the five doc files modified.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.1, 4.2_

- [x] 2. Fix stale LLM provider and logging claims in the defense docs and master plan
  - Environment first: `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PYTHONDONTWRITEBYTECODE='1'`. C: is full. No npx, no dev servers, do not commit, write nothing to C:. Edit only `mindmate/docs/defense/*.md` and `mindmate/docs/MINDMATE_MASTER_PLAN.md` (if affected).
  - (a) LLM providers: read `backend/app/llm/cloudflare.py`, `openrouter.py`, `chain.py`, the config, and `docs/decisions/0003-free-llm-providers.md` to confirm model names and order (Cloudflare Workers AI first, then OpenRouter free chain, then templates; commit d6db965). Update every LLM provider row or sentence that describes OpenRouter as the only provider. Keep the 2026-12-16 429/404 observation as a dated historical fact. Mark live Cloudflare behavior UNVERIFIED (live check not run, no credentials configured). State free-tier limits only as written in 0003; mark anything else UNVERIFIED.
  - The "LLM connection" row in the section 2.5 table keeps its weight. Change its percentage only with a one-line justification, then recompute the total with the arithmetic shown and keep the roadmap progress table consistent.
  - (b) Logging: grep `mindmate/backend/app` for `logging` and `getLogger`. Rewrite section 5.1 of `MindMate_AI_Master_Technical_Documentation.md` to describe what is actually logged. Confirm no message text, tokens, or secrets are logged by reading the log calls; if that cannot be confirmed, write UNVERIFIED. State whether the rule "log lexicon, threshold, rule-table, and model version per analysis" is met through `analyses.provenance`.
  - Keep structure and tone, no em-dash chains, leave Roman Urdu content unchanged.
  - Verify: grep the docs and confirm no present-tense claim that OpenRouter is the only provider or that the backend has no logging; re-add the 2.5 table sum; `git status --short` shows only doc files modified.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 1.1, 1.3, 1.4, 1.5, 1.6, 3.2, 3.5, 4.2_

- [-] 3. Update defense docs for the frontend and write the viva preparation pack
  - Documentation only; change no code. Verify every fact in code, git and the reports before writing; mark anything unconfirmed UNVERIFIED; invent nothing.
  - Environment first: C: is nearly full. Run `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'`. No tests needed except reading reports. Start no dev servers, write nothing to C:, do not commit.
  - Sources to read (headings and the parts needed, not whole files): `mindmate/docs/decisions/0007-frontend-experience.md`, `mindmate/docs/eval_reports/frontend_traceability.md`, `mindmate/docs/eval_reports/phase_c_traceability.md`, `mindmate/docs/eval_reports/synthetic_patterns.md`, `mindmate/docs/frontend_manual_check.md`, `mindmate/docs/roman_urdu_ui_review.md`, `mindmate/docs/defense/screens/*.png` (list them), and `git log --oneline 30ee466..HEAD` for the frontend commits.
  - Facts to state as verified (re-check each before writing):
    - Frontend spec "Sukoon" is done (36 tasks).
    - Last gates: frontend 435 tests; backend 749 passed, 0 skipped; eslint and tsc clean; `npm audit` 0; ruff clean on app and tests.
    - Bundle entry went from 722,492 B to about 60.5 kB. Initial JS is 471,317 B (about 157 kB gzip), above the 130 kB target, recorded in 0007.
    - The 88-capture screenshot matrix passes contrast, target-size, overflow, CLS and console checks.
    - Safety fix: crisis replies now carry active rows from `crisis_resources`; public `GET /v1/crisis-resources` (no login, no consent, cached, rate-limited); structured `crisis` payload; the frontend crisis container shows only backend text and real resources.
    - Visual review caught a real defect that unit tests could not: MotionProvider was not mounted, so assistant replies, insight cards and crisis cards were invisible.
    - Consent copy was corrected because the Cloudflare path does not request no-retention (only OpenRouter does).
    - The Roman Urdu UI review list of 247 keys is pending human review.
  - Edit `mindmate/docs/defense/MindMate_AI_Master_Technical_Documentation.md`:
    - Recompute the section 2.5 completion table with unchanged weights, show the arithmetic per row and for the total, and label it an estimate.
    - Proposed rows to verify and justify: Frontend 75% to 90%; Safety layer 50% to 60% (helplines now reach the user; lexicon and resources are still human-authored and empty); Deployment 10% to 15% (production build hygiene and budget checks, no Docker or CI yet); Documentation 80% to 90%. The expected total is about 76; use what the arithmetic gives.
    - Add a frontend section (design language, screens, accessibility, performance, the screenshot harness, the contract check).
    - Update the test table, the safety section and the limitations.
  - Edit `MindMate_AI_Implementation_Roadmap.md`: status line, frontend done with commits, progress table consistent with the master doc, remaining steps.
  - Edit `MindMate_AI_Architecture_Diagrams.md`: add a frontend diagram (shell, gate, routes, session, API layer, MSW modes) and the crisis path end to end.
  - Edit `MindMate_AI_Viva_Question_Bank.md`: fix stale answers about the frontend; add 10 to 12 new questions with honest answers on these topics:
    - why this design language and these fonts;
    - how accessibility was checked and what was not;
    - why code splitting, and what the numbers are;
    - how the crisis path works end to end, and why help is outside login and consent;
    - how mocks are kept honest (contract snapshot);
    - what the screenshot harness caught that tests missed;
    - what is still human-authored;
    - what happens if the AI provider is down;
    - what the evaluation does and does not show;
    - the biggest limitation and what you would do next.
  - Create `mindmate/docs/defense/MindMate_AI_Viva_Preparation_Pack.md` with these parts:
    1. a 2-minute project pitch;
    2. a 10-minute demo script, step by step, using sample mode (`vite --mode screenshot` with `?scene=insight`, `?scene=crisis`, `?scene=trend`) so the demo works without internet, plus the dev-mode path with the backend, with exact commands from `frontend_manual_check.md`; what to say at each step; a fallback if something fails (the PNGs in `docs/defense/screens/`);
    3. the 10 numbers to remember, each with its source file;
    4. the top 15 likely examiner questions with short answers pointing to the full answers in the question bank;
    5. honest limitations and how to say them;
    6. a who-did-what placeholder section for the two students to fill in (leave it as a template, do not invent who did what);
    7. a final checklist for the viva day.
  - Leave Roman Urdu content unchanged; no em-dash chains; keep structure and tone.
  - Verify: grep the defense docs for stale frontend claims ("not built", "pending" for screens now built, old percentages such as "about 70%" in current-state lines); re-add the 2.5 table; confirm every number in the pack appears in its cited source; `git status --short` shows only doc files modified.
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_

## Notes

- Tasks 1 and 2 are completed; task 3 is the only open task. No task has sub-tasks and nothing is optional.
- Do not run this workflow's task as implementation of any code change.

## Task Dependency Graph

```json
{"waves":[{"id":0,"tasks":["1"]},{"id":1,"tasks":["2"]},{"id":2,"tasks":["3"]}]}
```
