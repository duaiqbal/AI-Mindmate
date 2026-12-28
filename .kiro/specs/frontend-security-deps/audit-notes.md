# Audit notes (Task 1)

Source: `npm audit --json` in `mindmate/frontend`, registry https://registry.npmjs.org/ (reachable). Totals: 2 critical, 1 high, 7 moderate (10 entries). Versions below were checked with `npm view`.

## Findings

| package | severity | advisory | path | current | fixed | proposed action | dev-only |
|---|---|---|---|---|---|---|---|
| vite | critical | GHSA-p4f5-76q4-ffq7 (CVE-2026-140097), RCE via dev server, only when exposed with `--host` / `server.host` | direct devDependency | 8.3.6 | **8.3.7** confirmed (GHSA lists v8.3.7; audit range `>=8.3.0 <8.3.7`). 8.4.6 exists on npm and is the audit `fixAvailable`, but the GHSA page does not name 8.4.x, so 8.4.6 is UNVERIFIED as a fix | parent bump: pin vite `8.3.7` (first patched; same minor, lowest risk) | yes (dev server, not in build output) |
| cross-spawn | critical (GHSA-ghv9-86vm-4v8m, range `>=7.0.0 <7.1.0`), high (GHSA-m6qr-m48x-3xhh `<7.1.0`; GHSA-w3gc-668g-rf8f `<7.1.1`, CVSS 8.1) | see left | eslint@9.39.5 -> cross-spawn@7.0.6 | 7.0.6 | **7.1.1** (audit range ends `<7.1.1`; version exists on npm). Release notes not read, so exact fix content UNVERIFIED beyond audit ranges | exact-pinned override `"cross-spawn": "7.1.1"` (eslint 9.39.5 requires `^7.0.6`, so compatible; no newer eslint needed) | yes |
| parse5 | high | GHSA-wp8c-jm64-5g84 (DoS, surrogate pairing; range `>=7.0.0 <8.1.1`) | jsdom@31.0.0 -> parse5@8.1.0 (and parse5-parser-stream@8.1.0 -> parse5, deduped) | 8.1.0 | **8.1.1** (audit range; exists on npm) | exact-pinned override `"parse5": "8.1.1"` (jsdom 31.0.0 requires `^8.1.0`). Alternative: bump jsdom to 31.3.0 (latest), but its dependency ranges were not checked | yes (test env only) |
| minimatch | moderate | GHSA-g3hv-75wg-m249 (`>=7.0.0 <11.0.1`), GHSA-c859-jr93-m5j4 (`>=7.4.0 <=11.0.7`, CVSS 5.4) | typescript-eslint@8.72.1 -> @typescript-eslint/typescript-estree@8.72.1 -> minimatch@10.2.6 | 10.2.6 | **11.0.8** is the first version above the audit range; exists on npm (engines node `20 \|\| >=22`). First-patched status inferred from audit ranges only, UNVERIFIED against the advisory pages | parent bump: typescript-eslint `8.77.0` (audit says non-major; its estree 8.77.0 depends on `^11.0.1`, which a fresh install resolves to >=11.0.8). Confirm after install; add override `"minimatch"` scoped to estree only if it still resolves <=11.0.7 | yes |
| typescript-eslint | moderate | via minimatch | direct devDependency | 8.72.1 | 8.77.0 (audit fixAvailable; exists; peers `eslint ^8.57 \|\| ^9 \|\| ^10`, `typescript >=4.8.4 <6.1.0`, both satisfied by 9.39.5 and 5.9.3) | exact pin `8.77.0` | yes |
| @typescript-eslint/eslint-plugin, parser, type-utils, typescript-estree, utils | moderate | via minimatch (range 6.16.0 - 8.72.2) | children of typescript-eslint | 8.72.1 | 8.77.0 (same release train) | resolved by the typescript-eslint bump, no direct edit | yes |

Note: eslint's own minimatch@3.1.5 is not flagged (audit ranges start at 7.0.0).

## Peer ranges against target vite 8.3.7

| package | peer vite range | result |
|---|---|---|
| @vitejs/plugin-react 6.2.1 | `^8.0.0` | satisfied, no bump |
| @tailwindcss/vite 4.3.4 | `^5.2.0 \|\| ^6 \|\| ^7 \|\| ^8` | satisfied, no bump |
| vitest 5.1.0 | `^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0` | satisfied, no bump |

vite 8.3.7 dependency changes vs 8.3.6: rolldown `~1.2.16` -> `~1.2.18`. The advisory says the fix is in Rolldown 1.2.17. Vite 8.4.6 would move to rolldown `~1.6.0`, a larger change.

## Proposed package.json changes (for task 2)

- `vite`: `8.3.6` -> `8.3.7`
- `typescript-eslint`: `8.72.1` -> `8.77.0`
- `overrides`: `"cross-spawn": "7.1.1"`, `"parse5": "8.1.1"` (plus scoped minimatch only if needed)

## UNVERIFIED

- Whether vite 8.4.x is patched (GHSA page names 8.3.7, 8.2.5, 8.1.7 only). Not needed for the 8.3.7 plan.
- Fixed versions for cross-spawn (7.1.1), parse5 (8.1.1), minimatch (11.0.8): taken from the audit's vulnerable ranges and npm registry existence. Individual GHSA pages were not fetched.
- Whether typescript-eslint 8.77.0 resolves minimatch >=11.0.8 on install (check with `npm ls minimatch` in task 2).
- jsdom 31.3.0 dependency ranges (not checked; only relevant if the parse5 override is rejected).

## Task 2 changes

- `vite` (devDependency): `8.3.6` -> `8.3.7`. First patched version for GHSA-p4f5-76q4-ffq7.
- `typescript-eslint` (devDependency): `8.72.1` -> `8.77.0`. Pulls typescript-estree 8.77.0, which resolves minimatch 11.0.28 (patched).
- `overrides.cross-spawn`: added `7.1.1`. Clears the cross-spawn advisories under eslint; within eslint's `^7.0.6` range.
- `overrides.parse5`: added `8.1.1`. Clears GHSA-wp8c-jm64-5g84 under jsdom; within jsdom's `^8.1.0` range.
- No minimatch override needed. No new dependencies.

Results: `npm ls` shows vite 8.3.7 (all deduped), cross-spawn 7.1.1 (overridden), parse5 8.1.1 (overridden), minimatch 11.0.28 under typescript-estree (eslint keeps unflagged 3.1.5). `npm audit`: 0 info/low/moderate/high/critical. vitest: 48/48 passed. No `^`/`~` versions in package.json.

## Task 3 verification

Run in `mindmate/frontend` with TEMP/TMP/npm cache on D:. No code or config fixes were needed.

| command | result |
|---|---|
| `node_modules\.bin\vitest.cmd run` | exit 0. 6 files, 48/48 tests passed (vitest 5.1.0) |
| `node_modules\.bin\eslint.cmd .` | exit 0, no errors, no warnings |
| `node_modules\.bin\tsc.cmd -b` | exit 0, no errors |
| `node_modules\.bin\vite.cmd build` | exit 0. vite 8.3.7, 530 modules, built in 810 ms. Only a chunk-size warning (JS bundle 708.72 kB > 500 kB), which is not caused by the upgrade |
| `npm audit --json` | exit 0. info 0, low 0, moderate 0, high 0, critical 0, total 0 (365 dependencies) |

Files changed by this task: only this notes file. Working tree changes in the frontend remain `package.json` and `package-lock.json` from task 2.
