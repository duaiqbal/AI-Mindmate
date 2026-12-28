# Design Document

## Overview

A documentation-only change. No runtime code changes, so there is no Correctness Properties section. Verification uses grep and arithmetic checks. The dominant language of the workspace is Python, but no code is written.

## Approach

1. Gather Evidence:
   - `git log --oneline` to confirm the commit hashes.
   - Read `backend/app/auth/jwt.py`, `backend/app/db/postgres.py`, `backend/app/api/` (consent, ratelimit, data_rights, chat), `backend/app/config.py`, and the frontend login and consent code.
   - Check `docs/decisions/0004*` and `0005*` exist.
   - Search `backend/app` for memory tier code to decide the memory status.
   - Run the backend tests from `mindmate/backend` with `.venv\Scripts\python.exe -m pytest -q --basetemp=D:\mm-dev\pytest-tmp`.
   - Run the frontend tests from `mindmate/frontend` with `node_modules\.bin\vitest.cmd run`.
2. Edit files in this order: Master Technical Documentation, Implementation Roadmap, Viva Question Bank, Architecture Diagrams, Master_Plan. Use targeted replacements only.
3. Completion arithmetic: for each row, new score times weight, then the sum. Show the per-row products and the total in the table. Label it an estimate.

## Architecture

No runtime architecture changes. Evidence is read from code and git, then written into Markdown files.

## Components and Interfaces

| File | Change |
|---|---|
| `mindmate/docs/defense/MindMate_AI_Master_Technical_Documentation.md` | Sections 2.5, 4.7, 5.3, roadmap table, schema and RLS status, frontend percentage |
| `mindmate/docs/defense/MindMate_AI_Implementation_Roadmap.md` | Line 3 status, Step 4 Phase B, progress table |
| `mindmate/docs/defense/MindMate_AI_Viva_Question_Bank.md` | Only statements of missing auth, persistence, rate limit, consent, or old percentage |
| `mindmate/docs/defense/MindMate_AI_Architecture_Diagrams.md` | Same restriction |
| `mindmate/docs/MINDMATE_MASTER_PLAN.md` | Phase B done, section 7 status |

## Data Models

None. The only structured data is the weighted Completion_Table (row, weight, score, weight times score, total).

## Correctness Properties

Not applicable. This is a documentation-only change; PBT does not apply. Verification uses grep and arithmetic checks.

## Error Handling

- If a fact does not match the code or git history, write what the code shows and report the difference.
- If a test run fails, report the real numbers and failures, and do not claim a passing count.
- Unconfirmable items get an UNVERIFIED marker.

## Testing Strategy

Example-based checks only:
- grep for `about 52%`, `52%`, and `Today: none` in the Defense_Docs returns no stale auth claims.
- Recompute the Completion_Table sum by hand or with a one-line Python expression and compare it to the written total.
- Test counts in the docs equal the fresh run output.
- `git status` shows only the five documentation areas above as modified.
