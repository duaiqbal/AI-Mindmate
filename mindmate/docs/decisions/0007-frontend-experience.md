# 0007 — Frontend Experience ("Sukoon")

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

One monolithic JS chunk — the design spec lists this as problem P3. Code-splitting is a goal of this spec.

## New dependencies

| Package | Version | License | Reason |
|---|---|---|---|
| `@fontsource/literata` | `6.0.2` | OFL-1.1 | Self-hosted Literata serif for assistant replies and insights; privacy (no Google Fonts request) |
| `@fontsource/atkinson-hyperlegible-next` | `6.0.0` | OFL-1.1 | Self-hosted Atkinson Hyperlegible Next sans for UI and user text; privacy, and high legibility for Roman Urdu readers |
| `lucide-react` | `1.97.0` | ISC | Approved 20-icon set, one consistent 24 px grid, tree-shakeable per icon via `src/ui/icons.ts` |
| `playwright` | `1.66.1` | Apache-2.0 | Screenshot harness only — renders each screen to PNG for visual review without the owner running the app |

All four are `devDependencies`. None ship to production in the main bundle (font CSS is imported in `src/theme/fonts.ts`; playwright is a test tool; lucide icons are tree-shaken via `src/ui/icons.ts`).

### Version notes

- **`lucide-react`**: The design spec references `1.96.0`; latest stable at time of install is `1.97.0`. Pinned to `1.97.0`. Confirm approved icon names still present in 1.97.0 tarball in task 1.5.
- **`playwright`**: Design spec and npm both show `1.66.1`. ✓
- **`@fontsource/literata`**: Design spec and npm both show `6.0.2`. ✓
- **`@fontsource/atkinson-hyperlegible-next`**: Design spec and npm both show `6.0.0`. ✓

## UNVERIFIED

None. All four packages confirmed on npm with the commands:  
`npm view <pkg> version license`

## Open choices (from design)

- Fraunces as an alternative to Literata — left open for the owner.
- Variable vs. static font files — static chosen for smaller transfer size (70 692 B vs. 92 844 B).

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
