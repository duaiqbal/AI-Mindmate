# Requirements Document

## Introduction

Phase B (authentication, persistence, consent, rate limiting, data rights) is implemented, but the defense and planning documents still describe it as missing. This spec brings those documents in line with the code, git history, and fresh test runs. Only documentation files are changed. Python code and frontend code are not changed.

## Glossary

- **Doc_Updater**: The agent or person executing the documentation update task.
- **Defense_Docs**: The files under `mindmate/docs/defense/`: Master Technical Documentation, Implementation Roadmap, Viva Question Bank, Architecture Diagrams.
- **Master_Plan**: `mindmate/docs/MINDMATE_MASTER_PLAN.md`.
- **Completion_Table**: The weighted completion table in section 2.5 of the Master Technical Documentation, and the matching progress table in the Implementation Roadmap.
- **Evidence**: A code location, a commit hash, or a fresh test run output.
- **Viva_Pack**: `mindmate/docs/defense/MindMate_AI_Viva_Preparation_Pack.md`.
- **UNVERIFIED**: Marker for any claim without Evidence.

## Requirements

### Requirement 1: Phase B reflected in documents

**User Story:** As a project owner, I want the defense documents to reflect Phase B, so that I do not present outdated claims at the defense.

#### Acceptance Criteria

1. WHEN the Doc_Updater edits a claim, THE Doc_Updater SHALL verify the claim against code, git history, or a test run before writing it.
2. THE Doc_Updater SHALL cite Evidence for every changed claim.
3. IF a claim cannot be verified, THEN THE Doc_Updater SHALL mark the claim UNVERIFIED.
4. THE Doc_Updater SHALL keep the existing document structure, tone, and Roman Urdu content unchanged.
5. THE Doc_Updater SHALL avoid em-dash chains in new text.
6. THE Doc_Updater SHALL leave all files outside the Defense_Docs and the Master_Plan unchanged.

### Requirement 2: Auth, persistence, rate limit, consent described as done

**User Story:** As a reviewer, I want authentication, persistence, rate limit, and consent described as done, so that the documents match the system.

#### Acceptance Criteria

1. THE Master Technical Documentation SHALL state in section 4.7 and section 5.3 the verified current behavior of JWT verification, RLS-aware persistence, consent gate, and rate limit.
2. THE Master Technical Documentation SHALL update the roadmap table row for Phase B and the "Database schema and RLS" status to reflect the verified state.
3. THE Implementation Roadmap SHALL present Step 4 Phase B as done, with the commits 85cff6c, acde7a0, e43a2c4, 1d94318, and 7050cb6 after the Doc_Updater confirms each in git history.
4. WHEN the Viva Question Bank or Architecture Diagrams state auth, persistence, rate limit, or consent as missing, THE Doc_Updater SHALL correct only those statements.
5. THE Doc_Updater SHALL mention the frontend security fix commit 6ecea69 and decision records 0004 and 0005 after confirming they exist.
6. THE Doc_Updater SHALL list as not done: live Supabase test, Cloudflare live check, Roman Urdu emotion model, crisis content, Phase C reasoning, deployment, and evaluation, each only if the Doc_Updater confirms it is still true.

### Requirement 3: Transparent progress numbers

**User Story:** As a reviewer, I want transparent progress numbers, so that the completion estimate can be checked.

#### Acceptance Criteria

1. WHEN the Doc_Updater updates test counts, THE Doc_Updater SHALL use the numbers from a fresh backend run and a fresh frontend run.
2. THE Doc_Updater SHALL recompute the Completion_Table with unchanged weights and show the arithmetic.
3. THE Doc_Updater SHALL label the total an estimate, not a measurement.
4. THE Doc_Updater SHALL give each changed row a one-line justification tied to Evidence.
5. THE Doc_Updater SHALL apply the same figures in the Master Technical Documentation and the Implementation Roadmap.
6. THE Master_Plan SHALL mark Phase B done and state which memory tiers in section 7 are implemented, based on a code check.

### Requirement 4: Machine constraints respected

**User Story:** As a maintainer, I want the work to respect machine constraints, so that nothing breaks on a full C: drive.

#### Acceptance Criteria

1. THE Doc_Updater SHALL set TEMP, TMP, PIP_CACHE_DIR, npm_config_cache, and PYTHONDONTWRITEBYTECODE to D: paths before running commands.
2. THE Doc_Updater SHALL write nothing to the C: drive, start no dev servers, use no npx, and make no commit.

### Requirement 5: LLM provider chain and logging described accurately

**User Story:** As a reviewer, I want the LLM provider and logging statements to match the code, so that stale claims do not appear at the defense.

#### Acceptance Criteria

1. THE Defense_Docs and the Master_Plan SHALL describe the LLM provider order verified in the code and in decision record 0003: Cloudflare Workers AI first, then the OpenRouter free chain, then templates.
2. THE Doc_Updater SHALL mark live Cloudflare behavior UNVERIFIED and SHALL keep the dated OpenRouter 429/404 observation as a historical fact.
3. THE Doc_Updater SHALL mark UNVERIFIED any free-tier limit not stated in decision record 0003.
4. IF the Doc_Updater changes the percentage of the "LLM connection" row, THEN THE Doc_Updater SHALL give a one-line justification, recompute the total with the arithmetic shown, and apply the same figures in the roadmap progress table.
5. THE Master Technical Documentation SHALL state in section 5.1 what the backend logs, based on a search of `mindmate/backend/app` for `logging` and `getLogger`.
6. IF the Doc_Updater cannot confirm that no message text, token, or secret is logged, THEN THE Doc_Updater SHALL mark that statement UNVERIFIED.
7. THE Master Technical Documentation SHALL state whether the per-analysis version logging rule is met through `analyses.provenance`.

### Requirement 6: Defense documents current after the frontend; viva preparation pack

**User Story:** As a project owner, I want the defense documents to describe the finished frontend and to include a viva preparation pack, so that I can present and answer questions from verified facts.

#### Acceptance Criteria

1. WHEN the Doc_Updater writes a frontend, safety, test, or performance claim, THE Doc_Updater SHALL verify the claim in code, git history, or the evaluation and frontend reports before writing the claim.
2. IF the Doc_Updater cannot verify a claim, THEN THE Doc_Updater SHALL mark the claim UNVERIFIED.
3. THE Doc_Updater SHALL recompute the Completion_Table with unchanged weights, show the arithmetic, and label the total an estimate.
4. THE Doc_Updater SHALL update the Master Technical Documentation, the Implementation Roadmap, the Architecture Diagrams, and the Viva Question Bank to describe the frontend, the crisis path, and the current test counts.
5. THE Doc_Updater SHALL create `mindmate/docs/defense/MindMate_AI_Viva_Preparation_Pack.md` containing a pitch, a demo script with a fallback, the numbers to remember with source files, likely examiner questions, honest limitations, a blank who-did-what template, and a viva-day checklist.
6. IF a number in the Viva_Pack does not appear in its cited source, THEN THE Doc_Updater SHALL correct the number or remove it.
7. THE Doc_Updater SHALL leave the who-did-what section of the Viva_Pack as an unfilled template.
8. THE Doc_Updater SHALL change no code, leave Roman Urdu content unchanged, and make no commit.
