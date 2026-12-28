# 0005 - Frontend dependency security fixes

## Status and date

Accepted and implemented, 2026-12-28 (system clock). Spec: `.kiro/specs/frontend-security-deps/`. Working notes: `.kiro/specs/frontend-security-deps/audit-notes.md`.

## Context

`npm audit` in `mindmate/frontend` reported 10 entries: 2 critical, 1 high, 7 moderate. All affected packages are dev-only tooling (dev server, linting, test environment). None ships in the build output.

## Findings

| Package | Severity | Advisory ID(s) | Before | After | Status |
|---|---|---|---|---|---|
| vite | critical | GHSA-p4f5-76q4-ffq7 (CVE-2026-140097) | 8.3.6 | 8.3.7 | Fixed. The advisory page names 8.3.7. |
| cross-spawn (via eslint) | critical, high | GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f | 7.0.6 | 7.1.1 (override) | Fixed per audit. Fixed version UNVERIFIED against advisory pages. |
| parse5 (via jsdom) | high | GHSA-wp8c-jm64-5g84 | 8.1.0 | 8.1.1 (override) | Fixed per audit. Fixed version UNVERIFIED against advisory page. |
| minimatch (via typescript-estree) | moderate | GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 | 10.2.6 | 11.0.28 | Fixed per audit. Patched status UNVERIFIED against advisory pages. |
| typescript-eslint and its @typescript-eslint packages | moderate | via minimatch | 8.72.1 | 8.77.0 | Fixed by the version bump. |

eslint's own minimatch 3.1.5 is not flagged and is unchanged.

## Decisions

1. **vite `8.3.6` -> `8.3.7`.** First version the advisory page names as patched. Chosen over 8.4.6 (the audit's `fixAvailable`) because the page does not name 8.4.x, and 8.3.7 only moves rolldown from `~1.2.16` to `~1.2.18`, while 8.4.6 moves it to `~1.6.0`. Peer ranges of `@vitejs/plugin-react`, `@tailwindcss/vite` and `vitest` already accept 8.3.7.
2. **typescript-eslint `8.72.1` -> `8.77.0`.** Its typescript-estree resolves a patched minimatch (11.0.28) without an extra override.
3. **Override `cross-spawn` `7.1.1` (exact).** Clears the cross-spawn advisories under eslint 9.39.5, which requires `^7.0.6`, so 7.1.1 is within its range.
4. **Override `parse5` `8.1.1` (exact).** Clears GHSA-wp8c-jm64-5g84 under jsdom 31.0.0, which requires `^8.1.0`, so 8.1.1 is within its range.

No new dependencies. All versions stay pinned exactly in `package.json` (no `^` or `~`).

## Verification

Run in `mindmate/frontend` after the changes:

| Command | Result |
|---|---|
| `vitest run` | 6 files, 48/48 tests passed |
| `eslint .` | exit 0, no errors or warnings |
| `tsc -b` | exit 0, no errors |
| `vite build` | exit 0 (vite 8.3.7, 530 modules) |
| `npm audit --json` | 0 findings at every severity (365 dependencies) |

## Residual risk and follow-ups

- All affected packages are dev-only. The vite advisory applies to the dev server when it is exposed with `--host` / `server.host`.
- The `cross-spawn` and `parse5` overrides are workarounds. Revisit them when eslint or jsdom is next updated, and remove an override once its parent requires a patched version itself.
- `vite build` warns that the JS bundle (708.72 kB) exceeds 500 kB. This is not caused by the upgrade and is out of scope here.

## UNVERIFIED

- Whether vite 8.4.x is patched (the GHSA page names 8.3.7, 8.2.5 and 8.1.7 only). Not needed for the 8.3.7 decision.
- Fixed versions for cross-spawn (7.1.1), parse5 (8.1.1) and minimatch (11.0.8 as the first version above the audit range). These were inferred from the audit's vulnerable ranges and npm registry existence. The individual GHSA pages were not read, and the cross-spawn release notes were not read.
- jsdom 31.3.0 dependency ranges (not checked; relevant only if the parse5 override is later rejected).
