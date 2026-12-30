# Implementation Plan: Frontend Experience ("Sukoon")

## Overview

Turns the MindMate frontend from a working prototype into a finished, specific product: the "Sukoon" design language, all screens redesigned, Phase C insights and mood trend made visible, and the helpline safety gap fixed. Full spec in `design.md` and `requirements.md` in this folder.

**Commit boundary:** each top-level task (1 to 11) is one orchestrator commit.

**Demo-critical subset (build first; tasks 7-11 are polish):** Tasks 1 (tokens, shell), 2 (API layer), 3 (crisis backend fix), 5 (Patterns screen), 6 (Talk redesign).

**Environment for every command** (C: is nearly full; write nothing there):

```powershell
$env:TEMP = 'D:\mm-dev\tmp'; $env:TMP = 'D:\mm-dev\tmp'
$env:npm_config_cache = 'D:\mm-dev\npm-cache'
$env:PLAYWRIGHT_BROWSERS_PATH = 'D:\mm-dev\ms-playwright'
$env:PYTHONDONTWRITEBYTECODE = '1'
```

- Run from `mindmate/frontend`: `node_modules\.bin\vitest.cmd run <file>`, `eslint.cmd`, `tsc.cmd -b`, `vite.cmd build`, `playwright.cmd`. **Never** npx.
- Backend from `mindmate/backend`: `mindmate\backend\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\<tag>`.
- Never start the dev server. Only the screenshot harness may start `vite preview`, and must stop it on every exit path.
- Redirect long output: `> D:\mm-dev\tmp\<tag>.log 2>&1; Get-Content D:\mm-dev\tmp\<tag>.log -Tail 20`.
- No new dependency without a one-line reason and an exact pin confirmed on npm. Do not commit. Keep tool output small (Kiro stores it on C:).

**Rules every task follows:** tests first; each sub-task is self-contained with its own passing tests and can be re-run from scratch if cancelled; maximum ~30 min per sub-task.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4", "2.1", "3.1"] },
    { "id": 2, "tasks": ["1.5", "2.2", "2.3", "3.2", "4.1"] },
    { "id": 3, "tasks": ["1.6", "2.4", "3.3"] },
    { "id": 4, "tasks": ["1.7", "5.1", "7.1", "8.1"] },
    { "id": 5, "tasks": ["5.2", "6.1", "7.2", "8.2"] },
    { "id": 6, "tasks": ["5.3", "6.2", "7.3", "8.3"] },
    { "id": 7, "tasks": ["5.4", "6.3", "8.4"] },
    { "id": 8, "tasks": ["6.4", "9.1"] },
    { "id": 9, "tasks": ["10.1", "10.2"] },
    { "id": 10, "tasks": ["4.2", "10.3"] },
    { "id": 11, "tasks": ["11"] }
  ]
}
```

## Tasks

- [x] 1. Design foundation
  _Model: Opus 5.5. This task sets tokens, fonts, components and the shell that all other tasks build on._

  - [x] 1.1 Baseline, decision record and dependency verification
    - Read: design "Dependencies", "Performance plan and budget"
    - Rebuild with current code: `node_modules\.bin\vite.cmd build > D:\mm-dev\tmp\t11.log 2>&1; Get-Content D:\mm-dev\tmp\t11.log -Tail 10`. Record JS and CSS sizes in `mindmate/docs/decisions/0007-frontend-experience.md`. On npm confirm exact versions and licences for `@fontsource/literata`, `@fontsource/atkinson-hyperlegible-next`, `lucide-react`, `playwright`. Pin them with one-line reasons in `package.json`. Run `npm install`. Create the decision record 0007 (baseline sizes, all new deps).
    - Files: `mindmate/docs/decisions/0007-frontend-experience.md`, `package.json`, `package-lock.json`
    - Tests: create empty `src/theme/tokens.test.ts` placeholder that imports the future `contrastPairs.ts` (fails until 1.2 — this is intentional).
    - Verify: `node_modules\.bin\vite.cmd build > D:\mm-dev\tmp\t11_after.log 2>&1; Get-Content D:\mm-dev\tmp\t11_after.log -Tail 5`
    - _Requirements: 2.1, 2.2_

  - [x] 1.2 Colour tokens and themes
    - Read: design "Visual language / Colour tokens", requirements R1
    - Replace the token section of `src/index.css` with the full `--sk-*` sheet (all Dawn `:root` and Dusk `:root[data-theme="dusk"]` values). Remove the default Tailwind palette with `--color-*: initial`. Expose tokens as Tailwind utilities with `@theme inline`. Write `src/theme/contrastPairs.ts` listing all 46 pairs from the design table.
    - Files: `src/index.css`, `src/theme/contrastPairs.ts`
    - Tests: `src/theme/tokens.test.ts` - computes WCAG ratio for every pair in both themes; fails on text pair < 4.5:1 or UI pair < 3:1; names missing tokens. `src/theme/noHardcodedColors.test.ts` - scans `src/**/*.{ts,tsx,css}` for hex/rgb/hsl literals and Tailwind default palette classes; fails and names the file.
    - Verify: `node_modules\.bin\vitest.cmd run src/theme/tokens.test.ts src/theme/noHardcodedColors.test.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.9_

  - [x] 1.3 Typography and fonts
    - Read: design "Visual language / Typography", requirements R2
    - Add `@fontsource/literata` and `@fontsource/atkinson-hyperlegible-next` Latin-subset imports in `src/theme/fonts.ts`. Set font-family tokens in `index.css`. Add fallback stacks. Set `font-synthesis: none` and `min-font-size: 0.8125rem` in base layer. Import `fonts.ts` from `main.tsx`.
    - Files: `src/theme/fonts.ts`, `src/index.css`, `src/main.tsx`
    - Tests: `src/theme/fonts.test.ts` - asserts the CSS custom properties for font families are defined and the fallback strings are present (uses a computed style check in jsdom).
    - Verify: `node_modules\.bin\vitest.cmd run src/theme/fonts.test.ts && node_modules\.bin\vite.cmd build > D:\mm-dev\tmp\t13.log 2>&1; Get-Content D:\mm-dev\tmp\t13.log -Tail 5`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 1.4 Motion provider and presets
    - Read: design "Visual language / Motion", requirements R3
    - Create `src/motion/MotionProvider.tsx` (LazyMotion domAnimation strict + MotionConfig reducedMotion="user"). Create `src/motion/presets.ts` with variants `messageEntry`, `cardUnfold`, `cardFold`, `disclosureHeight` - all tween, no spring, no bounce. Reduced-motion variants use opacity-only. Set `MotionGlobalConfig.skipAnimations = true` in `src/test/setup.ts`. Wrap the app in MotionProvider in `main.tsx`.
    - Files: `src/motion/MotionProvider.tsx`, `src/motion/presets.ts`, `src/test/setup.ts`, `src/main.tsx`
    - Tests: `src/motion/motion.test.tsx` - renders MotionProvider without error; skipAnimations set; under window.matchMedia prefers-reduced-motion, presets return opacity-only variants.
    - Verify: `node_modules\.bin\vitest.cmd run src/motion/motion.test.tsx`
    - _Requirements: 3.1, 3.2, 3.4, 3.5, 3.6_

  - [x] 1.5 Icons, brand marks and UI primitives
    - Read: design "Visual language / Iconography", "Components and interfaces / UI_Primitives", requirements R4, R5
    - Create `src/ui/icons.ts` re-exporting only the 20 approved lucide-react icons. Create `src/brand/` SVG components: MindMateMark, MoodShape1-5, QuestionMark - each 24x24 viewBox, currentColor, aria-hidden unless a label is passed. Create `src/ui/`: Button (min-height 44px), Disclosure (aria-expanded, panel not rendered while collapsed), Dialog (focus trap, inert on rest of body, Escape closes), Field (label+hint+counter+error linked with for/aria-describedby), Notice (icon+text, never colour-only), RadioCards (fieldset+legend, native radio inputs), Card, VisuallyHidden. No Radix, no shadcn. Update `index.html` with favicon link.
    - Files: `src/ui/icons.ts`, `src/brand/*.tsx`, `src/ui/*.tsx`, `index.html`
    - Tests: `src/ui/primitives.test.tsx` - Disclosure toggles aria-expanded; Dialog traps focus and returns it; Field links error; RadioCards arrow-key navigation; Button min height; Notice visible without colour; MoodShapes have distinct outlines.
    - Verify: `node_modules\.bin\vitest.cmd run src/ui/primitives.test.tsx && node_modules\.bin\tsc.cmd -b`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_

  - [x] 1.6 Shell, navigation and Help now route
    - Read: design "Layout and navigation", "Screens / 1. Shell", requirements R6, R7
    - Rewrite `src/AppShell.tsx` and `src/shell/`: skip link targeting `#main`, header with Help_Entry (always present), responsive Nav_Bar (bottom bar on phones, side rail from md breakpoint), Gate logic (login → consent → app), Route_Focus (focus h1 and update document.title on route change), dev banner. Add routes `/patterns` and `/help`. Update the NAV array. Keep all existing routes.
    - Files: `src/AppShell.tsx`, `src/shell/Gate.tsx`, `src/shell/Header.tsx`, `src/shell/NavBar.tsx`, `src/shell/RouteFocus.tsx`
    - Tests: `src/shell/shell.test.tsx` - skip link is first focusable element; Help_Entry present on all routes; Route_Focus moves focus to h1 and sets document.title; NavBar present; Gate shows each state; dev banner in dev mode only.
    - Verify: `node_modules\.bin\vitest.cmd run src/shell/shell.test.tsx && node_modules\.bin\tsc.cmd -b`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 1.7 Theme module and pre-paint script
    - Read: design "Runtime modes", requirements R1.6, R1.7, R1.8
    - Create `src/theme/theme.ts`, `src/theme/useTheme.ts`, `src/theme/useThemeTokens.ts`. Persist theme choice in `localStorage["mindmate.theme"]`. Add inline `<script>` in `index.html` that reads the stored theme and language and applies `data-theme` and `lang` before first paint. Update `perf-budget.json` with initial budget (main chunk < 100 kB, total JS < 300 kB, CSS < 30 kB).
    - Files: `src/theme/theme.ts`, `src/theme/useTheme.ts`, `src/theme/useThemeTokens.ts`, `index.html`, `mindmate/frontend/perf-budget.json`
    - Tests: `src/theme/prePaint.test.ts` - for each stored preference the inline script sets the expected data-theme and lang attribute values in jsdom.
    - Verify: `node_modules\.bin\vitest.cmd run src/theme/prePaint.test.ts && node_modules\.bin\vite.cmd build > D:\mm-dev\tmp\t17.log 2>&1; Get-Content D:\mm-dev\tmp\t17.log -Tail 10`
    - _Requirements: 1.6, 1.7, 1.8_

- [x] 2. API layer, mocks and contract check
  _Model: Sonnet 5.5_

  - [x] 2.1 TypeScript types and endpoint table
    - Read: design "Data models / Frontend types", requirements R8
    - Rewrite `src/api/types.ts` aligned to backend schemas: `Insight`, `InsightEvidence`, `InsightList`, updated `ChatResponse` (optional `crisis: { message: string; resources: CrisisResource[] }`), updated `MoodTrends` (optional `trend`), `CrisisResource`, `CrisisResources`, updated `ExportBundle` (with `evidence_items`, `insight_corrections`). Create `src/api/endpoints.ts` with the `ENDPOINTS` constant. Verify each key against `mindmate/backend/app/api/schemas.py`.
    - Files: `src/api/types.ts`, `src/api/endpoints.ts`
    - Tests: `src/api/types.test.ts` - TypeScript compile-only checks: import and assign each type; shape guards compile.
    - Verify: `node_modules\.bin\tsc.cmd -b`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

  - [x] 2.2 TanStack Query hooks
    - Read: design "API layer / Hooks", requirements R9
    - Add to `src/api/hooks.ts`: `useInsights()`, `useRejectInsight()` (optimistic card removal, rollback on error with the card restored in its original position, 422 triggers rollback). Update `useMoodTrends` to include `trend`. Add `useCrisisResources()` with `src/api/crisisCache.ts` (localStorage `mindmate.crisisResources.v1`). Keep all existing hooks.
    - Files: `src/api/hooks.ts`, `src/api/crisisCache.ts`
    - Tests: `src/api/hooks.test.ts` - useRejectInsight optimistic removal then rollback on 422; useCrisisResources returns cached entry; storage key whitelist (only `mindmate.theme`, `mindmate.lang`, `mindmate.crisisResources.v1`).
    - Verify: `node_modules\.bin\vitest.cmd run src/api/hooks.test.ts`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11_

  - [x] 2.3 MSW handlers and sample data
    - Read: design "Mocks and the contract check / Handler sets", requirements R10
    - Create `src/mocks/sampleHandlers.ts` for Sample_Mode (scene query param: `insight`, `crisis`, `empty`). Update `src/mocks/handlers.ts` with `GET /v1/insights`, `POST /v1/insights/:key/correction`, `GET /v1/crisis-resources`, `GET /v1/mood/entries` using SAMPLE / PLACEHOLDER data. Create `src/mocks/devHandlers.ts` with `/sample-insight` and `/sample-crisis` triggers. Create `src/mocks/start.ts` choosing handler set by mode.
    - Files: `src/mocks/sampleHandlers.ts`, `src/mocks/handlers.ts`, `src/mocks/devHandlers.ts`, `src/mocks/start.ts`
    - Tests: `src/mocks/handlers.test.ts` - all endpoints return expected shapes; SAMPLE / PLACEHOLDER; crisis resource phone is null or empty; no digit-run phone numbers.
    - Verify: `node_modules\.bin\vitest.cmd run src/mocks/handlers.test.ts`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9_

  - [x] 2.4 Contract check and dist/budget checks
    - Read: design "Mocks and the contract check / Contract check", requirements R11
    - Create `mindmate/backend/tools/export_api_contract.py`. Run it once to generate `src/api/contract/openapi.json`. Create `src/api/contract/validate.ts`. Create `src/api/contract/contract.test.ts`. Create `mindmate/backend/tests/test_api_contract_snapshot.py`. Create `mindmate/frontend/scripts/check-dist.mjs` (no SAMPLE text, no mockServiceWorker.js in dist/). Create `mindmate/frontend/scripts/check-budget.mjs` with `perf-budget.json`.
    - Files: `mindmate/backend/tools/export_api_contract.py`, `mindmate/backend/tests/test_api_contract_snapshot.py`, `src/api/contract/openapi.json`, `src/api/contract/validate.ts`, `src/api/contract/contract.test.ts`, `mindmate/frontend/scripts/check-dist.mjs`, `mindmate/frontend/scripts/check-budget.mjs`, `mindmate/frontend/perf-budget.json`
    - Tests: `src/api/contract/contract.test.ts`, `mindmate/backend/tests/test_api_contract_snapshot.py`
    - Verify: `node_modules\.bin\vitest.cmd run src/api/contract/contract.test.ts && mindmate\backend\.venv\Scripts\python.exe -m pytest mindmate/backend/tests/test_api_contract_snapshot.py -q -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\t24`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9_

- [x] 3. Backend crisis-resources fix
  _Model: Opus 5.5. Supervised: review every diff before accepting. This task touches the safety path._

  - [x] 3.1 Repository, migration and crisis route
    - Read: design "Backend changes / Repository and migration", "Backend changes / Crisis route", requirements R12
    - Add `list_active_resources(repo)` to `app/db/repository.py` protocol and both implementations. Create `mindmate/supabase/migrations/20270102000000_crisis_resources_public_read.sql` with an anon read policy for active rows only (no service-role key). Create `app/api/crisis.py` with `GET /v1/crisis-resources`: no auth, no consent, returns active rows, `Cache-Control: max-age=300`, rate-limited 10 req/min by IP. Register in `app/main.py`.
    - Files: `app/db/repository.py`, `app/db/postgres.py`, `mindmate/supabase/migrations/20270102000000_crisis_resources_public_read.sql`, `app/api/crisis.py`, `app/main.py`
    - Tests: `tests/test_crisis_route.py` - 200 with empty list; 200 with active rows; inactive rows excluded; no token needed; rate-limit header; LLM never called. Run against in-memory and pgserver.
    - Verify: `mindmate\backend\.venv\Scripts\python.exe -m pytest tests/test_crisis_route.py -q -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\t31 && mindmate\backend\.venv\Scripts\python.exe -m ruff check --no-cache app/api/crisis.py app/db/repository.py`
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10_

  - [x] 3.2 Chat route crisis payload
    - Read: design "Backend changes / Chat route and crisis payload", requirements R13
    - In `app/api/chat.py` load active resources via `list_active_resources` before calling `respond`. Pass them as `crisis_resources`. Extend `ChatResponse` / schemas to include optional `crisis: { message: str, resources: list[dict] }` (populated only on crisis, `reply` unchanged for compatibility). Create `mindmate/backend/tests/test_no_invented_contacts.py` scanning source, tests and fixtures for phone-like digit runs and non-.invalid URLs in crisis-related data.
    - Files: `app/api/chat.py`, `app/api/schemas.py`, `mindmate/backend/tests/test_no_invented_contacts.py`
    - Tests: `tests/test_chat_crisis_payload.py` - crisis reply has crisis.message and crisis.resources; non-crisis has no crisis field; LLM never called on crisis path; `test_no_invented_contacts.py`.
    - Verify: `mindmate\backend\.venv\Scripts\python.exe -m pytest tests/test_chat_crisis_payload.py tests/test_no_invented_contacts.py -q -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\t32`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9_

  - [x] 3.3 Mood entries route and trend limits
    - Read: design "Backend changes / Mood entries and trend limits", requirements R14
    - Add `GET /v1/mood/entries` to `app/api/mood.py` returning today's entries for the authenticated user. Expose `mk_min_n` and `mk_alpha` from the loaded policy in the `trend` object of `GET /v1/mood/trends`. Update schemas and contract snapshot.
    - Files: `app/api/mood.py`, `app/api/schemas.py`, `src/api/contract/openapi.json`
    - Tests: `tests/test_mood_entries_route.py` - entries today only; trend has mk_min_n and mk_alpha; existing tests pass.
    - Verify: `mindmate\backend\.venv\Scripts\python.exe -m pytest tests/test_mood_entries_route.py tests/test_mood_trend_api.py -q -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\t33`
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_

- [ ] 4. Screenshot harness
  _Model: Sonnet 5.5_

  - [x] 4.1 Install Playwright and harness skeleton
    - Read: design "Screenshot harness", requirements R15.1-R15.5
    - Install `playwright@1.66.1` to devDependencies (one-line reason: render each screen to PNG for visual review without the owner running the app). Install Chromium shell to `D:\mm-dev\ms-playwright` using `PLAYWRIGHT_BROWSERS_PATH`. Create `mindmate/frontend/scripts/screenshots.mjs` and `scripts/lib/`: build in screenshot mode, start `vite preview`, capture shell and login only, stop server. Output PNGs to `D:\mm-dev\screens/`. Add `report.json`.
    - Files: `mindmate/frontend/scripts/screenshots.mjs`, `scripts/lib/*.mjs`, `package.json`, `package-lock.json`
    - Tests: verify only - run `--only shell --quick` and confirm PNGs exist and report.json has no failures.
    - Verify: `node_modules\.bin\playwright.cmd install --only-shell chromium 2>&1 | Select-Object -Last 3; node scripts/screenshots.mjs --only shell --quick --out D:\mm-dev\screens 2>&1 | Tee-Object D:\mm-dev\tmp\t41.log | Select-Object -Last 10`
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

  - [~] 4.2 Full capture matrix and automated checks
    - Read: design "Screenshot harness", requirements R15.6-R15.12
    - Extend harness to cover all screens x 2 themes x 2 languages x 2 viewports. Add automated checks: contrast of rendered text, touch target sizes >= 24px, horizontal overflow, CLS, console errors. Exit 1 on any failure. Copy representative PNGs to `mindmate/docs/defense/screens/`.
    - Files: `scripts/lib/checks.mjs`, `mindmate/docs/defense/screens/`
    - Tests: verify only - run full harness and read report.json.
    - Verify: `node scripts/screenshots.mjs --out D:\mm-dev\screens 2>&1 | Tee-Object D:\mm-dev\tmp\t42.log | Select-Object -Last 15; Get-Content D:\mm-dev\screens\report.json | ConvertFrom-Json | Select-Object failed`
    - _Requirements: 15.6, 15.7, 15.8, 15.9, 15.10, 15.11, 15.12_

- [ ] 5. Insight card and Patterns screen
  _Model: Sonnet 5.5_

  - [x] 5.1 InsightCard shared component
    - Read: design "Screens / 6. Insight card", requirements R16
    - Create `src/insights/InsightCard.tsx`: role="article", accessible name from the question, Literata question text, "Based on N days", quoted evidence snippets with dates, "How was this worked out?" Disclosure (message-level comparison explained in plain English, Bonferroni correction in plain English, policy version, placeholder note), "That's not right" button. No diagnosis wording, no score outside the Disclosure. `cardUnfold` animation. After correction: confirmation line, focus management, aria-live announcement.
    - Files: `src/insights/InsightCard.tsx`
    - Tests: `src/insights/InsightCard.test.tsx` - renders question in Literata; evidence quoted with dates; button calls mutation; confirmation shown after; focus moves to confirmation; Disclosure toggle; no score outside Disclosure; no diagnosis/cause wording.
    - Verify: `node_modules\.bin\vitest.cmd run src/insights/InsightCard.test.tsx`
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.9, 16.10, 16.11, 16.12_

  - [x] 5.2 Patterns screen
    - Read: design "Screens / 6. Insight card and Patterns", requirements R17
    - Create `src/insights/PatternsScreen.tsx`: h1 (focused on route change), header explanation paragraph, useInsights hook, states: loading, empty ("Patterns appear once you have shared your thoughts across several days. There is nothing to review yet."), error, 403 consent message, list of InsightCard. After correction: focus moves to next card or h1 if none remain. Document title.
    - Files: `src/insights/PatternsScreen.tsx`
    - Tests: `src/insights/PatternsScreen.test.tsx` - loading state; empty state text; error state; 403 consent message; list renders; correction removes card; focus on first remaining or h1; no score visible.
    - Verify: `node_modules\.bin\vitest.cmd run src/insights/PatternsScreen.test.tsx && node_modules\.bin\tsc.cmd -b`
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9_

  - [x] 5.3 Fake-contact scan (frontend)
    - Read: design "Security and privacy / Fake contact data rule", requirements R13.9
    - Create `src/help/noInventedContacts.test.ts`: scan `src/`, `public/`, `src/i18n/locales/` for phone-like digit runs (7+ in a row not `+0` prefix), real URLs with non-.invalid hosts in crisis-related files, the words helpline/hotline outside approved patterns. Must pass green.
    - Files: `src/help/noInventedContacts.test.ts`
    - Tests: `src/help/noInventedContacts.test.ts`
    - Verify: `node_modules\.bin\vitest.cmd run src/help/noInventedContacts.test.ts`
    - _Requirements: 13.9_

  - [~] 5.4 Patterns screenshots
    - Run the harness for `/patterns` only (empty, with 1 insight, 403 state) and review the PNGs. Fix anything that does not match the design. Copy representative PNGs to `mindmate/docs/defense/screens/patterns-*.png`.
    - Files: `mindmate/docs/defense/screens/patterns-*.png` (and any component fixes)
    - Tests: visual review of PNGs.
    - Verify: `node scripts/screenshots.mjs --only patterns --out D:\mm-dev\screens 2>&1 | Select-Object -Last 10`
    - _Requirements: 15_

- [x] 6. Talk screen redesign
  _Model: Sonnet 5.5; crisis container (task 6.4): Opus 5.5, Supervised_

  - [x] 6.1 Chat session and composer
    - Read: design "Screens / 4. Talk", requirements R18.1-R18.10, R18.18
    - Create `src/chat/session.tsx` (provider: conversation state, turns, draft, conversation_id, corrections; persists across route changes in memory; clears on sign-out and account deletion). Rewrite `src/chat/Composer.tsx`: auto-growing textarea, Enter sends / Shift+Enter newline, 4000-char limit counter shown near limit, disabled while sending, draft kept on error. Update chat hook to pass dismissed_insights from session.corrections.
    - Files: `src/chat/session.tsx`, `src/chat/Composer.tsx`
    - Tests: `src/chat/session.test.tsx` - draft kept on error; corrections merge; clears on sign-out. `src/chat/Composer.test.tsx` - Enter sends; Shift+Enter newline; counter near limit; disabled during send.
    - Verify: `node_modules\.bin\vitest.cmd run src/chat/session.test.tsx src/chat/Composer.test.tsx`
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9, 18.10, 18.18_

  - [x] 6.2 Message bubbles, assistant message and "Why this reply?"
    - Read: design "Screens / 4. Talk", "Screens / 5. Why this reply?", requirements R18.11, R19
    - Rewrite `src/chat/MessageBubble.tsx` for user messages. Create `src/chat/AssistantMessage.tsx`: open text block, MindMate mark, timestamp, messageEntry animation, long-word wrap. Create `src/chat/WhyThisReply.tsx` and `src/chat/explain.ts`: Disclosure with plain-language explanation from strategy, dialogue_act, possible feelings (marked unconfirmed), fallback flag. No raw labels, no nuances, no confidence values. Skips unknown strategy/act values.
    - Files: `src/chat/MessageBubble.tsx`, `src/chat/AssistantMessage.tsx`, `src/chat/WhyThisReply.tsx`, `src/chat/explain.ts`
    - Tests: `src/chat/WhyThisReply.test.tsx` - shows strategy text; feelings marked unconfirmed; fallback shown; unknown strategy/act skipped; no confidence value; Disclosure toggle.
    - Verify: `node_modules\.bin\vitest.cmd run src/chat/WhyThisReply.test.tsx && node_modules\.bin\tsc.cmd -b`
    - _Requirements: 18.11, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7_

  - [x] 6.3 Insight card in chat
    - Read: design "Screens / 4. Talk", requirements R18.12, R18.13
    - In `src/chat/ChatScreen.tsx`: render InsightCard (from task 5.1) under assistant messages when insights is non-empty. After correction: card disappears, confirmation shown, aria-live announcement, focus management. Never show on crisis replies (is_crisis true). Rewrite the full ChatScreen with the new components from tasks 6.1 and 6.2.
    - Files: `src/chat/ChatScreen.tsx`
    - Tests: `src/chat/ChatScreen.test.tsx` - insight card shown; correction removes it; focus moves; announcement; no insight card on crisis reply; states: loading, error, 429.
    - Verify: `node_modules\.bin\vitest.cmd run src/chat/ChatScreen.test.tsx`
    - _Requirements: 18.1, 18.12, 18.13, 18.14, 18.15, 18.16, 18.17_

  - [x] 6.4 Crisis container
    - _Opus 5.5. Supervised: review every diff. This renders the safety reply._
    - Read: design "Screens / 4. Talk / Crisis reply", requirements R20
    - Create `src/chat/CrisisReply.tsx` and `src/help/ResourceCard.tsx`. CrisisReply: deep plum container (crisis token, no red), HandHeart icon with label "Support message", crisis.message text exactly as received (no editing), ResourceCard list from crisis.resources, "Open Help now" link. ResourceCard: name, tel: link for phone, URL link, notes. Never an insight card or "Why this reply?" on crisis replies. No invented numbers.
    - Files: `src/chat/CrisisReply.tsx`, `src/help/ResourceCard.tsx`
    - Tests: `src/chat/CrisisReply.test.tsx` - renders crisis.message text unchanged; ResourceCard renders tel: and url: links; no insight card; runs noInventedContacts scan on these files.
    - Verify: `node_modules\.bin\vitest.cmd run src/chat/CrisisReply.test.tsx && node_modules\.bin\vitest.cmd run src/help/noInventedContacts.test.ts`
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_

- [x] 7. Check-in and Trends screens
  _Model: Sonnet 5.5_

  - [x] 7.1 Check-in screen
    - Read: design "Screens / 7. Check-in", requirements R21
    - Create `src/mood/CheckInScreen.tsx` and `src/mood/MoodScale.tsx`. Five-point scale: each point has a distinct Brand_Mark shape, a text label (Very low / Low / Okay / Good / Great), RadioCards group. Labels always visible, meaning never colour-only. Optional note (max 1000 chars) with counter. Confirmation. Today's entries list from GET /v1/mood/entries. No streaks, no praise, no judgement.
    - Files: `src/mood/CheckInScreen.tsx`, `src/mood/MoodScale.tsx`
    - Tests: `src/mood/CheckInScreen.test.tsx` - all labels visible; RadioCards keyboard navigation; note counter; submission; today's entries shown; no streak text.
    - Verify: `node_modules\.bin\vitest.cmd run src/mood/CheckInScreen.test.tsx`
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8, 21.9_

  - [x] 7.2 Trends screen
    - Read: design "Screens / 8. Trends", requirements R22
    - Create `src/dashboard/TrendsScreen.tsx`, `src/dashboard/TrendSummary.tsx`, `src/dashboard/MoodChart.tsx` (lazy-loaded Recharts). TrendSummary: hedged sentence from trend.label and trend.n, "Not enough data yet" with days-needed from trend.mk_min_n. S/z/p/slope in a Disclosure. No diagnosis. Keep chart design from current DashboardScreen.
    - Files: `src/dashboard/TrendsScreen.tsx`, `src/dashboard/TrendSummary.tsx`, `src/dashboard/MoodChart.tsx`
    - Tests: `src/dashboard/TrendSummary.test.tsx` - rising/falling/not_enough_evidence sentences; days-needed shown; Disclosure for stats; no diagnosis or verdict wording.
    - Verify: `node_modules\.bin\vitest.cmd run src/dashboard/TrendSummary.test.tsx && node_modules\.bin\tsc.cmd -b`
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 22.7, 22.8, 22.9, 22.10, 22.11_

  - [x] 7.3 Check-in and Trends screenshots
    - Run the harness for `/check-in` and `/trends`. Review PNGs. Fix visual issues. Copy representative PNGs to `mindmate/docs/defense/screens/`.
    - Files: `mindmate/docs/defense/screens/`
    - Tests: visual review.
    - Verify: `node scripts/screenshots.mjs --only check-in,trends --out D:\mm-dev\screens 2>&1 | Select-Object -Last 10`
    - _Requirements: 15_

- [x] 8. Login, consent, memory, settings and Help now
  _Model: Sonnet 5.5_

  - [x] 8.1 Login screen
    - Read: design "Screens / 2. Login", requirements R23
    - Rewrite `src/auth/LoginScreen.tsx`: centered column, MindMate mark and wordmark (Literata), h1 from copy, two-sentence what/not, raised card with existing Supabase sign-in/sign-up, privacy note, Help now link. States: sign-in, sign-up (password hint "At least 8 characters."), busy, failed (no provider detail, no password), confirm-email. Errors move focus to alert.
    - Files: `src/auth/LoginScreen.tsx`
    - Tests: `src/auth/LoginScreen.test.tsx` - both states render; error moves focus; no password echoed; Help now link present; non-diagnostic two sentences present.
    - Verify: `node_modules\.bin\vitest.cmd run src/auth/LoginScreen.test.tsx`
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5_

  - [x] 8.2 Consent screen
    - Read: design "Screens / 3. Consent", requirements R24
    - Rewrite `src/consent/ConsentScreen.tsx` and create `src/consent/ConsentDeclined.tsx`. Four Disclosures (What is saved / How replies / Who can see / You stay in control). Two equal-size buttons "I agree" / "Not now". No pre-checked boxes. Declined view: "That's okay", why chat paused, Help now link, "Read it again". No dark patterns.
    - Files: `src/consent/ConsentScreen.tsx`, `src/consent/ConsentDeclined.tsx`
    - Tests: `src/consent/ConsentScreen.test.tsx` - Disclosures toggle; both buttons equal size; agree posts; not-now shows declined view; Help now on declined view; no checkbox.
    - Verify: `node_modules\.bin\vitest.cmd run src/consent/ConsentScreen.test.tsx`
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10_

  - [x] 8.3 Memory screen
    - Read: design "Screens / 10. What I remember", requirements R25
    - Rewrite `src/memory/MemoryScreen.tsx`: list with edit and delete, empty state, plain explanation of what is remembered. Keep existing API hooks.
    - Files: `src/memory/MemoryScreen.tsx`
    - Tests: `src/memory/MemoryScreen.test.tsx` - list renders; empty state; edit and delete; explanation present.
    - Verify: `node_modules\.bin\vitest.cmd run src/memory/MemoryScreen.test.tsx`
    - _Requirements: 25.1, 25.2, 25.3_

  - [x] 8.4 Settings screen and Help now screen
    - Read: design "Screens / 9. Settings", "Screens / 10. Help now", requirements R26, R27
    - Rewrite `src/settings/SettingsScreen.tsx`: language RadioCards, theme RadioCards, export button (downloads JSON), delete account (DeleteDialog with typed confirmation). Create `src/settings/DeleteAccountDialog.tsx`. Create `src/help/HelpScreen.tsx`: resource cards from useCrisisResources, empty state (developer-only warning in dev mode, no invented text in production), Help now always reachable.
    - Files: `src/settings/SettingsScreen.tsx`, `src/settings/DeleteAccountDialog.tsx`, `src/help/HelpScreen.tsx`
    - Tests: `src/settings/SettingsScreen.test.tsx` - language changes; theme changes; export; delete dialog typed confirmation. `src/help/HelpScreen.test.tsx` - resource cards; empty state; dev warning only in dev; no invented numbers.
    - Verify: `node_modules\.bin\vitest.cmd run src/settings/SettingsScreen.test.tsx src/help/HelpScreen.test.tsx`
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8, 26.9, 27.1, 27.2, 27.3, 27.4, 27.5, 27.6_

- [x] 9. i18n parity and Roman Urdu review list
  _Model: Sonnet 5.5_

  - [x] 9.1 Locale files, parity test and review list
    - Read: design "Internationalisation", requirements R28, R29, R30
    - Create `src/i18n/locales/en/` and `src/i18n/locales/roman_ur/` namespace files for every screen (app, nav, shell, auth, consent, chat, why, insight, patterns, mood, checkin, trends, memory, settings, help). Migrate all existing strings. Add all new strings from tasks 1-8. Create `src/i18n/locales/roman_ur/_review.json` listing every new roman_ur key. Update `src/i18n/index.ts` to load with `import.meta.glob`. Create `src/i18n/parity.test.ts`, `src/i18n/guardrails.test.ts`, `src/i18n/review.test.ts`. Create `mindmate/docs/roman_urdu_ui_review.md`.
    - Files: `src/i18n/locales/**`, `src/i18n/index.ts`, `src/i18n/parity.test.ts`, `src/i18n/guardrails.test.ts`, `src/i18n/review.test.ts`, `mindmate/docs/roman_urdu_ui_review.md`
    - Tests: parity (all en keys in roman_ur), guardrails (no denylist terms, no percentages, no digit runs), review (_review.json synced).
    - Verify: `node_modules\.bin\vitest.cmd run src/i18n/parity.test.ts src/i18n/guardrails.test.ts src/i18n/review.test.ts`
    - _Requirements: 28.1, 28.2, 28.3, 28.4, 28.5, 29.1, 29.2, 29.3, 30.1, 30.2, 30.3, 30.4_

- [ ] 10. Accessibility pass and performance budget
  _Model: Sonnet 5.5_

  - [x] 10.1 Accessibility test file
    - Read: design "Accessibility", requirements R31
    - Create `src/a11y/a11y.test.tsx`: visible focus on all interactive elements; focus management after route change and after card removal; aria-live regions present and announce; colour-independent meaning (disable CSS in tests); keyboard-only navigation of all UI_Primitives; text resize 200% (CSS transform in jsdom). Testing Library role queries only; no jest-axe.
    - Files: `src/a11y/a11y.test.tsx`
    - Tests: `src/a11y/a11y.test.tsx`
    - Verify: `node_modules\.bin\vitest.cmd run src/a11y/a11y.test.tsx`
    - _Requirements: 31.1, 31.2, 31.3, 31.4, 31.5, 31.6, 31.7, 31.8, 31.9, 31.10, 31.11, 31.12, 31.13_

  - [x] 10.2 Code splitting and budget check
    - Read: design "Performance plan and budget", requirements (all tasks)
    - Add `React.lazy` and `Suspense` for all screen routes. Add `() => import(...)` for MoodChart and any other heavy component. Build, run `check-budget.mjs`, record after sizes in decision record 0007. If main chunk > 100 kB, split further until it passes.
    - Files: `src/main.tsx`, `src/AppShell.tsx`, `mindmate/docs/decisions/0007-frontend-experience.md`
    - Tests: `node scripts/check-budget.mjs`
    - Verify: `node_modules\.bin\vite.cmd build > D:\mm-dev\tmp\t102.log 2>&1; Get-Content D:\mm-dev\tmp\t102.log -Tail 15; node scripts/check-budget.mjs`
    - _Requirements: all_

  - [~] 10.3 Final screenshots and manual check doc
    - Read: design "Screenshot harness", "Manual check doc", requirements R15
    - Run the full capture matrix and fix any remaining check failures. Create `mindmate/docs/frontend_manual_check.md` with exact PowerShell to start backend (APP_ENV=development, AUTH_MODE=dev-anonymous, uvicorn) and frontend dev server with blank Supabase vars, the URL, what to check on each screen, the two sample triggers and release blockers (crisis_resources empty, Roman Urdu patterns PENDING HUMAN REVIEW). Create `src/test/manualCheckDoc.test.ts` that opens the doc and checks expected commands and release-blocker sections appear.
    - Files: `mindmate/docs/frontend_manual_check.md`, `src/test/manualCheckDoc.test.ts`, `mindmate/docs/defense/screens/`
    - Tests: `src/test/manualCheckDoc.test.ts`
    - Verify: `node_modules\.bin\vitest.cmd run src/test/manualCheckDoc.test.ts && node scripts/screenshots.mjs --out D:\mm-dev\screens 2>&1 | Select-Object -Last 15`
    - _Requirements: 15_

- [~] 11. Final checkpoint
  _Model: Auto. Run all quality gates. Report counts, failures and before/after sizes._
  - Run `node_modules\.bin\vitest.cmd run > D:\mm-dev\tmp\t11_vitest.log 2>&1; Get-Content D:\mm-dev\tmp\t11_vitest.log -Tail 5`
  - Run `node_modules\.bin\eslint.cmd . > D:\mm-dev\tmp\t11_eslint.log 2>&1; Get-Content D:\mm-dev\tmp\t11_eslint.log -Tail 5`
  - Run `node_modules\.bin\tsc.cmd -b > D:\mm-dev\tmp\t11_tsc.log 2>&1; Get-Content D:\mm-dev\tmp\t11_tsc.log -Tail 5`
  - Run `node_modules\.bin\vite.cmd build > D:\mm-dev\tmp\t11_build.log 2>&1; Get-Content D:\mm-dev\tmp\t11_build.log -Tail 10`
  - Run `node scripts/check-dist.mjs && node scripts/check-budget.mjs`
  - Run `npm audit --json > D:\mm-dev\tmp\t11_audit.json 2>&1; (Get-Content D:\mm-dev\tmp\t11_audit.json | ConvertFrom-Json).metadata.vulnerabilities`
  - Run backend: `mindmate\backend\.venv\Scripts\python.exe -m pytest -q -rs -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\t11 > D:\mm-dev\tmp\t11_pytest.log 2>&1; Get-Content D:\mm-dev\tmp\t11_pytest.log -Tail 5`
  - Run `mindmate\backend\.venv\Scripts\python.exe -m ruff check --no-cache . > D:\mm-dev\tmp\t11_ruff.log 2>&1; Get-Content D:\mm-dev\tmp\t11_ruff.log -Tail 2`
  - Run `node scripts/screenshots.mjs --out D:\mm-dev\screens 2>&1 | Select-Object -Last 15`. Review one PNG per screen.
  - Write `mindmate/docs/eval_reports/frontend_traceability.md`: requirements to test files, same format as `phase_c_traceability.md`, produced by reading tests, no invented numbers.
  - _Requirements: all_

## Requirement coverage

| Req | Implemented in |
|---|---|
| 1 (Colour tokens) | 1.2 |
| 2 (Typography) | 1.3 |
| 3 (Motion) | 1.4 |
| 4 (Icons) | 1.5 |
| 5 (UI primitives) | 1.5 |
| 6 (Shell) | 1.6 |
| 7 (Language) | 1.6, 9.1 |
| 8 (API layer) | 2.1 |
| 9 (Hooks) | 2.2 |
| 10 (Mock modes) | 2.3, 10.3 |
| 11 (Contract check) | 2.4 |
| 12 (Crisis BE repository + route) | 3.1 |
| 13 (Crisis payload + scan) | 3.2, 5.3 |
| 14 (Mood BE) | 3.3 |
| 15 (Screenshot harness) | 4.1, 4.2, 5.4, 7.3, 10.3, 11 |
| 16 (Insight card) | 5.1 |
| 17 (Patterns screen) | 5.2 |
| 18 (Talk screen) | 6.1, 6.2, 6.3, 6.4 |
| 19 (Why this reply?) | 6.2 |
| 20 (Crisis reply) | 6.4 |
| 21 (Check-in) | 7.1 |
| 22 (Trends) | 7.2 |
| 23 (Login) | 8.1 |
| 24 (Consent) | 8.2 |
| 25 (Memory) | 8.3 |
| 26 (Settings) | 8.4 |
| 27 (Help now) | 8.4 |
| 28 (i18n files) | 9.1 |
| 29 (Guardrails) | 9.1 |
| 30 (Review list) | 9.1 |
| 31 (Accessibility) | 10.1 |

## Notes

The design has no Correctness Properties section (explained in design.md "Testing strategy"). Property tests would not find a different class of bug for UI wiring, layout and rendering; example tests plus the screenshot harness cover these.

The old `.kiro/specs/frontend-phase-c/` folder was superseded by this spec and can be deleted.
