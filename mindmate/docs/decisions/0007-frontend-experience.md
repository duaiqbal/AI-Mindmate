# 0007 â€” Frontend Experience ("Sukoon")

**Date:** 2025-01-02  
**Status:** Active  
**Spec:** `.kiro/specs/frontend-experience`

## Context

Task 1.1 baseline: build the current code, record sizes, pin new dependencies.

## Baseline bundle sizes (before this spec)

| Asset | Size | Gzip |
|---|---|---|
| `dist/assets/index-*.js` | 708.72 kB | 213.01 kB |
| `dist/assets/index-*.css` | 14.16 kB | 3.64 kB |

One monolithic JS chunk â€” the design spec lists this as problem P3. Code-splitting is a goal of this spec.

## New dependencies

| Package | Version | License | Reason |
|---|---|---|---|
| `@fontsource/literata` | `6.0.2` | OFL-1.1 | Self-hosted Literata serif for assistant replies and insights; privacy (no Google Fonts request) |
| `@fontsource/atkinson-hyperlegible-next` | `6.0.0` | OFL-1.1 | Self-hosted Atkinson Hyperlegible Next sans for UI and user text; privacy, and high legibility for Roman Urdu readers |
| `lucide-react` | `1.97.0` | ISC | Approved 20-icon set, one consistent 24 px grid, tree-shakeable per icon via `src/ui/icons.ts` |
| `playwright` | `1.66.1` | Apache-2.0 | Screenshot harness only â€” renders each screen to PNG for visual review without the owner running the app |

Added later for the defense PDF export (task 5 of `docs-progress-update`), all `devDependencies`, used only by `scripts/docs-to-pdf.mjs` and never imported by `src/`:

| Package | Version | Reason |
|---|---|---|
| `marked` | `18.4.5` | Converts the defense Markdown files to HTML before printing to PDF |
| `mermaid` | `13.0.0` | Renders the Mermaid diagrams in the defense documents to SVG inside the page before printing |
| `js-yaml` (npm `overrides`) | `4.3.3` | Transitive via `eslint` > `@eslint/eslintrc` (declared `^4.3.2`). Versions `>=4.0.0 <4.3.3` are flagged by GHSA-2xrw-5p2q-h55j (uncontrolled resource consumption), and 4.3.3 is the first patched release, so `npm audit` stays at 0 |

All four packages above the PDF table are `devDependencies`. None ship to production in the main bundle (font CSS is imported in `src/theme/fonts.ts`; playwright is a test tool; lucide icons are tree-shaken via `src/ui/icons.ts`).

### Version notes

- **`lucide-react`**: The design spec references `1.96.0`; latest stable at time of install is `1.97.0`. Pinned to `1.97.0`. Confirm approved icon names still present in 1.97.0 tarball in task 1.5.
- **`playwright`**: Design spec and npm both show `1.66.1`. âœ“
- **`@fontsource/literata`**: Design spec and npm both show `6.0.2`. âœ“
- **`@fontsource/atkinson-hyperlegible-next`**: Design spec and npm both show `6.0.0`. âœ“

## UNVERIFIED

None. All four packages confirmed on npm with the commands:  
`npm view <pkg> version license`

## Open choices (from design)

- Fraunces as an alternative to Literata â€” left open for the owner.
- Variable vs. static font files â€” static chosen for smaller transfer size (70 692 B vs. 92 844 B).

## Bundle sizes at task 2.4 (no code splitting yet)

Measured with `node scripts/check-budget.mjs` after `vite build` (production). Raw bytes, 1 kB = 1000 B.

| Item | Today | Budget (`perf-budget.json`) | Status |
|---|---|---|---|
| Entry JS (one chunk, 217.89 kB gzip) | 722,492 | 100,000 | over |
| Initial JS | 722,492 | 300,000 | over |
| Largest JS chunk | 722,492 | 500,000 | over |
| CSS (5.84 kB gzip) | 24,384 | 30,000 | ok |
| Fonts (4 files) | 70,692 | 75,000 | ok |

`check-budget.mjs` only warns until route and chart splitting (task 10.2); `--strict` makes it fail. Production builds drop `mockServiceWorker.js` (plugin in `vite.config.ts`, production mode only) and `scripts/check-dist.mjs` passes. Screenshot-mode builds keep the worker and fail the dist check on purpose.

## Bundle sizes after code splitting (task 10.2)

Raw bytes, 1 kB = 1000 B, production build, Supabase variables blank.

| Item | Before (task 2.4) | After | Budget now | Status |
|---|---|---|---|---|
| Entry JS | 722,492 | 60,580 | 100,000 | ok |
| Initial JS (entry + preloads, 9 files, about 130 kB gzip) | 722,492 | 402,292 | 445,000 (was 300,000) | ok |
| Largest JS chunk (`MoodChart`, Recharts) | 722,492 | 365,541 | 500,000 | ok |
| CSS | 24,384 | 25,326 | 30,000 | ok |
| Fonts | 70,692 (4 files) | 70,692 (4 files) | 75,000 / 4 | ok |
| JS chunks | 1 | 18 | | |

What was split:

- **Screens.** Talk, Check-in, Patterns, Trends, What I remember and Settings are `React.lazy` (`src/shell/routes.tsx`), one `Suspense` boundary around the signed-in routes with a fallback of `min-h-[60dvh]`, so nothing shifts. Login, consent, declined and Help stay eager: they are the first paint, and crisis help must not wait for a download.
- **Recharts** stays in the lazy `MoodChart` chunk.
- **supabase-js** is loaded with a dynamic import (`loadSupabase` in `src/auth/supabase.ts`) only when the URL and key are set. A build with dummy values gives a separate lazy chunk of 219,659 B and the same entry size. In dev mode (blank variables) the library is not in the build at all.
- **msw** is not in the production bundle: `main.tsx` imports `./mocks/start` only in dev and screenshot modes, and the production `index-*.js` contains no `msw` string. `check-dist` passes.
- **Vendor chunks** (`manualChunks` in `vite.config.ts`): `vendor-react` (174 kB), `vendor-router`, `vendor-query`, `vendor-motion`. Reason: the entry stays small (app code only, 60 kB) and library code is cached across releases. They are all needed on first paint, so they do not lower the initial total.
- **`RouteFocus`** now waits (MutationObserver on `#main`) for the h1 of a screen that is still loading, then sets the title and moves focus.

Budget change: the interim 300,000 B initial limit could not hold React DOM, router, query, i18n and motion together (about 391 kB before any screen). As the design says, the limit is the measurement plus about 10%: 445,000 B. `npm run check:budget` now runs `--strict`.

## Bundle sizes at the final checkpoint (task 11)

Commit 312c83d mounted `MotionProvider` (`LazyMotion` with `domAnimation`) in `main.tsx`. Without it, assistant replies, insight cards and crisis cards stayed invisible. The `domAnimation` features now ship in the first-paint `vendor-motion` chunk (96,027 B), so `check-budget --strict` failed at task 11: initial JS 471,317 B against 445,000 B. The Owner chose to rebaseline instead of loading the motion features lazily, because a lazy load would leave the crisis card at its initial style until a chunk downloads.

| Item | Task 10.2 | Task 11 | Budget now | Status |
|---|---|---|---|---|
| Entry JS | 60,580 | 60,496 | 100,000 | ok |
| Initial JS (entry + preloads, 9 files, about 157 kB gzip) | 402,292 | 471,317 | 518,000 (was 445,000) | ok |
| Largest JS chunk (`MoodChart`) | 365,541 | 365,588 | 500,000 | ok |
| CSS | 25,326 | 25,382 | 30,000 | ok |
| Fonts | 70,692 (4 files) | 70,692 (4 files) | 75,000 / 4 | ok |
| JS chunks | 18 | 18 | | |

The gzip figure is the sum of the `vite build` gzip column for the 9 initial files. It is above the 130 kB gzip that requirement 30.5 names for the entry chunk with its static imports. The entry chunk alone is 20.58 kB gzip.


## Locale files stay single files (task 9.1)

The design splits locales into per-namespace folders (`src/i18n/locales/<lang>/<namespace>.json`, merged with `import.meta.glob`). That split was deferred. Every screen task already added its keys to `en.json` and `roman_ur.json`, so the split would rewrite the imports and the loader for little gain this late, with a risk of breaking tests that pass now. Key paths are unchanged, so the split can be done later without touching components.

What was done instead, on the single files:

- `src/i18n/parity.test.ts`: same keys in both languages, same `{{placeholders}}` per key, no empty strings.
- `src/i18n/guardrails.test.ts`: no condition or treatment words (backend denylist plus `src/i18n/denylist.roman_ur.txt`), no `%`, no phone-like digit runs, no URLs. Keys under a `rules` segment may name what MindMate never does, but must contain a negation.
- The `_review` string in `roman_ur.json` became `src/i18n/locales/_review.roman_ur.json` (`status` plus `keys`). `src/i18n/review.test.ts` requires it to list exactly the roman_ur leaf keys. `src/i18n/index.ts` imports the two locale files by name, so the `_` file is never loaded as a language.
- `mindmate/docs/roman_urdu_ui_review.md` is the reviewer table, generated from the files.
- The Field character counter is now the `field.counter` key.
