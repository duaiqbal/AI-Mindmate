# Design Document

## Overview

A dependency-only change in `mindmate/frontend`. No application source changes are planned. Work proceeds in four steps: re-run the audit, confirm fixed versions from official sources, apply exact-pinned upgrades or `overrides`, then verify and record the result.

Property-based testing does not apply. The work is configuration and dependency management, so the Testing Strategy uses the existing test suite and command checks. This spec has no Correctness Properties section.

## Architecture

```mermaid
flowchart LR
    A[npm audit --json] --> B[Confirm fixed versions<br/>GitHub advisory / npm registry]
    B --> C[Pin upgrades or overrides<br/>package.json + lockfile]
    C --> D[Verification_Suite]
    D --> E[npm audit re-run]
    E --> F[Decision record 0005]
```

## Components and Interfaces

- `mindmate/frontend/package.json` and lockfile: the only files changed besides the record.
- `mindmate/docs/decisions/0005-frontend-security-deps.md`: new record. Follows the format of `0004-auth-and-persistence.md`.
- Strategy per finding:
  - vite: pin the first patched version (reported 8.4.6, to be confirmed). Check peer ranges of @vitejs/plugin-react, @tailwindcss/vite, and vitest against it, and bump them only if needed.
  - cross-spawn, parse5, minimatch: first try the parent package's patched release (for example jsdom for parse5, typescript-eslint for minimatch). Use an exact-pinned `overrides` entry only if the parent has no fix and the override does not break the Verification_Suite.
  - Any finding needing a breaking change: document it as residual risk, noting whether it is Dev_Only (the toolchain packages here are dev dependencies and do not ship in the `vite build` output).
- Commands run from `mindmate/frontend` with `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:npm_config_cache='D:\mm-dev\npm-cache'` set first. Tools run as `node_modules\.bin\vitest.cmd --run`, `eslint.cmd .`, `tsc.cmd -b`, `vite.cmd build`. No npx and no dev server.

## Data Models

Decision record sections: Context, Findings table (package, severity, advisory ID, before, after, status), Changes with one-line reasons, Residual risk (including Dev_Only flags), UNVERIFIED items.

## Error Handling

- If an upgrade breaks a Verification_Suite step, revert that package change, try the next candidate version or an override, and record the outcome.
- If the lockfile or install fails for lack of disk space, confirm the D: cache variables are set before retrying.
- If the advisory source is unreachable, mark the version "UNVERIFIED" and do not pin it without noting that in the record.

## Testing Strategy

Unit and command checks only:
- vitest: 48 existing tests pass.
- eslint: no errors or warnings.
- `tsc -b`: no errors.
- `vite build`: exit code 0.
- `npm audit --json`: 0 critical and 0 high, or each remaining one documented.
- A grep of `package.json` confirms no `^` or `~` prefixes.
