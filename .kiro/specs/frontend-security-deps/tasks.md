# Implementation Plan: Frontend Security Dependencies

## Overview

Dependency-only upgrade in `mindmate/frontend`. Do not start the dev server, do not use npx, and do not commit (the orchestrator commits). Before any npm or node command in each task, set:
`$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:npm_config_cache='D:\mm-dev\npm-cache'`
Run tools as `node_modules\.bin\vitest.cmd`, `eslint.cmd`, `tsc.cmd`, `vite.cmd`.

## Tasks

- [x] 1. Confirm advisories and fixed versions
  - Run `npm audit --json` in `mindmate/frontend`. Record each finding with severity, advisory ID, and dependency path in working notes.
  - Confirm the vite fixed version (reported 8.4.6) against the GitHub advisory GHSA-p4f5-76q4-ffq7 and the npm registry (`npm view vite versions`). For cross-spawn, parse5, and minimatch, find the parent package release that fixes each. Mark anything not confirmable as UNVERIFIED.
  - Check peer ranges (`npm view <pkg>@<version> peerDependencies`) of @vitejs/plugin-react, @tailwindcss/vite, and vitest against the target vite.
  - Verification: the notes list every finding with a confirmed or UNVERIFIED fixed version.
  - _Requirements: 1.1, 1.2, 1.3, 7.1, 7.2_

- [x] 2. Upgrade and pin dependencies
  - Edit `mindmate/frontend/package.json` to pin vite to the confirmed version, plus any parent package bumps from task 1. Use exact versions only.
  - Use an exact-pinned `overrides` entry only where no parent fix exists and the override is safe.
  - Run `npm install` to refresh the lockfile. Add no new dependency unless strictly needed, and note a one-line reason for each change.
  - Verification: `Select-String -Path package.json -Pattern '"[\^~]\d'` returns no matches, and `npm audit --json` shows the targeted findings resolved.
  - _Requirements: 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 7.1, 7.2, 7.3, 7.4_

- [x] 3. Run full verification
  - Run `node_modules\.bin\vitest.cmd --run` and confirm all 48 tests pass.
  - Run `node_modules\.bin\eslint.cmd .` and confirm 0 errors and 0 warnings.
  - Run `node_modules\.bin\tsc.cmd -b` and confirm 0 errors.
  - Run `node_modules\.bin\vite.cmd build` and confirm exit code 0.
  - Run `npm audit --json` and confirm 0 critical and 0 high, or note each remaining finding with reason and Dev_Only status.
  - If a step fails, adjust the upgrade (task 2) and rerun all steps.
  - _Requirements: 3.2, 3.3, 5.1, 5.2, 5.3, 5.4, 7.1, 7.2, 7.3_

- [x] 4. Write the decision record
  - Create `mindmate/docs/decisions/0005-frontend-security-deps.md` following the format of `0004-auth-and-persistence.md`: context, findings table (package, severity, advisory ID, before, after, status), one-line reason per changed dependency, residual risk with Dev_Only flags, and UNVERIFIED items.
  - Verification: `Get-Content mindmate\docs\decisions\0005-frontend-security-deps.md` shows all sections, and the advisory IDs and versions match the final `package.json` and audit output.
  - _Requirements: 3.2, 4.2, 6.1, 6.2_

## Notes

- No tasks are optional. The design has no Correctness Properties section, so there are no property tests.
- Each task's verification uses the commands listed in that task.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] }
  ]
}
```
