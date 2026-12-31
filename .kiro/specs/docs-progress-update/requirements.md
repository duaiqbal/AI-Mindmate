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
- **Defense_Guide**: `mindmate/docs/defense/MindMate_AI_Complete_Defense_Guide.md`, written in three parts for the two students, Aleesha Iftikhar and Tooba Iqbal (University of Haripur FYP).
- **Module_Section**: One numbered module section of the Defense_Guide (modules 2 to 19) that follows the nine-part structure in Requirement 7.
- **Master_Tech_Doc**: `mindmate/docs/defense/MindMate_AI_Master_Technical_Documentation.md`.
- **Question_Bank**: `mindmate/docs/defense/MindMate_AI_Viva_Question_Bank.md`.
- **Scratch_Script**: A calculation script stored under `D:\mm-dev\tmp\`, never in the repository.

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

### Requirement 7: Complete Defense Guide: every module explained for the students

**User Story:** As one of the two students defending MindMate AI, I want one guide that explains every module in plain language with a worked example, so that I can explain and defend every part myself.

#### Acceptance Criteria

1. THE Doc_Updater SHALL create the Defense_Guide in three parts, appended in order: part 1 (header, section 0, section 1, modules 2 to 5), part 2 (modules 6 to 13), part 3 (modules 14 to 20 and the appendix).
2. THE Defense_Guide header SHALL contain a how-to-use note, a reading order for the last week before the viva, and a table of contents for all three parts.
3. THE Defense_Guide SHALL contain section 0 "MindMate in one page" (problem, users, what MindMate is and is not, the thin slice, what is human-authored) and section 1 "A message from start to finish" (one real message traced through every stage with the file at each stage, the crisis path, and the fallback path).
4. THE Doc_Updater SHALL write each Module_Section with these nine parts in this order: (1) what it is in two sentences, (2) why it exists, (3) how it works step by step with real file and function names, (4) the maths or logic with one small worked example, (5) key design decisions and rejected alternatives with the decision record number, (6) how it is tested with real test file names, (7) limitations, (8) three likely viva questions with short answers and the Question_Bank number where one exists, (9) "Roman Urdu mein samjhein" in 4 to 6 plain sentences.
5. WHEN a Module_Section contains a worked example, THE Doc_Updater SHALL compute the example by hand and recompute it in a Scratch_Script before writing the numbers.
6. THE Doc_Updater SHALL mark each "Roman Urdu mein samjhein" part PENDING HUMAN REVIEW.
7. WHEN the Doc_Updater writes a fact, THE Doc_Updater SHALL verify the fact in the code, the tests, git history, decision records 0001 to 0007, the evaluation reports, or the existing Defense_Docs before writing the fact.
8. IF the Doc_Updater cannot verify a fact, THEN THE Doc_Updater SHALL mark the fact UNVERIFIED.
9. THE Doc_Updater SHALL write no invented dataset, licence, metric, helpline, phone number, URL, or free-tier limit in the Defense_Guide.
10. THE Defense_Guide SHALL link to the Master_Tech_Doc and the Question_Bank for detail and SHALL NOT duplicate the Master_Tech_Doc.
11. THE Defense_Guide SHALL use short sentences, avoid em-dash chains, use tables only where a table helps, and keep each Module_Section to between 1 and 2 pages.
12. THE Defense_Guide SHALL contain modules 2 to 5 in part 1, modules 6 to 13 in part 2, and modules 14 to 20 in part 3, using the module names given in tasks 4.1, 4.2, and 4.3.
13. THE Defense_Guide part 3 SHALL end with an appendix containing a glossary of every technical term used and a list of the 25 terms examiners ask about, each in one line.
14. WHEN the Doc_Updater finishes a part, THE Doc_Updater SHALL confirm that every number in the part appears in its cited source or in a Scratch_Script output, SHALL grep the Defense_Guide to confirm no phone number or URL was invented, and SHALL list the UNVERIFIED items.
15. THE Doc_Updater SHALL set TEMP and TMP to `D:\mm-dev\tmp`, read large documents in sections by grep and line ranges, run no tests, builds, or servers, write nothing to the C: drive, and make no commit.
16. THE Doc_Updater SHALL change no code and no file other than the Defense_Guide and the Scratch_Scripts.

### Requirement 8: Defense documents as PDF

**User Story:** As a project owner, I want every defense document as a readable PDF, so that I can read and present the documents at the viva without a Markdown viewer.

Glossary additions for this requirement:

- **PDF_Exporter**: The Node script `mindmate/frontend/scripts/docs-to-pdf.mjs`, run by the npm script `docs:pdf`.
- **Source_Docs**: The six Markdown files `MindMate_AI_Complete_Defense_Guide.md`, `MindMate_AI_Viva_Preparation_Pack.md`, `MindMate_AI_Viva_Question_Bank.md`, `MindMate_AI_Master_Technical_Documentation.md`, `MindMate_AI_Architecture_Diagrams.md`, and `MindMate_AI_Implementation_Roadmap.md` in `mindmate/docs/defense/`.
- **Combined_PDF**: `mindmate/docs/defense/pdf/MindMate_AI_Defense_Documents_All.pdf`.
- **Headless_Browser**: The Chromium headless shell installed under `D:\mm-dev\ms-playwright` and located through `PLAYWRIGHT_BROWSERS_PATH`.
- **Tmp_Dir**: `D:\mm-dev\tmp\`.

#### Acceptance Criteria

1. WHEN the PDF_Exporter runs, THE PDF_Exporter SHALL write one PDF per Source_Doc to `mindmate/docs/defense/pdf/` using the Source_Doc file name with the extension `.pdf`.
2. WHEN the PDF_Exporter runs, THE PDF_Exporter SHALL write the Combined_PDF with the documents in this order: Complete Defense Guide, Viva Preparation Pack, Viva Question Bank, Architecture Diagrams, Master Technical Documentation, Implementation Roadmap.
3. THE Combined_PDF SHALL start each document on a new page.
4. THE PDF_Exporter SHALL use A4 pages with margins of 18 mm, plus or minus 2 mm.
5. THE PDF_Exporter SHALL start each PDF with a cover page that shows the document title, "MindMate AI, Final Year Project, University of Haripur", the names Aleesha Iftikhar and Tooba Iqbal, the date of export, and the git commit hash.
6. THE PDF_Exporter SHALL place after the cover page a table of contents whose entries are built from the document headings and link to the heading pages.
7. THE PDF_Exporter SHALL print the page number in the footer and the document title in the header of each content page.
8. THE PDF_Exporter SHALL load the heading font from `@fontsource/literata` and the body font from `@fontsource/atkinson-hyperlegible-next` through local file URLs.
9. THE PDF_Exporter SHALL render tables with visible borders and repeat the header row on each page the table spans.
10. THE PDF_Exporter SHALL render code blocks in a monospace font with line wrapping.
11. WHEN a Source_Doc references an image by relative path, THE PDF_Exporter SHALL resolve the path against the Source_Doc directory and scale the image to at most the printable page width.
12. WHEN a Source_Doc contains a Mermaid code block, THE PDF_Exporter SHALL render the diagram as an SVG picture and wait until rendering has finished before printing.
13. IF a Mermaid diagram fails to render, THEN THE PDF_Exporter SHALL print the diagram source in a bordered box with a note that rendering failed and SHALL list the failed diagram in its final report.
14. THE PDF_Exporter SHALL use dark text on a white background with colours taken from the Sukoon palette in a print-safe form.
15. THE PDF_Exporter SHALL use one Headless_Browser instance, process one page at a time, and convert the documents one after another.
16. WHEN the PDF_Exporter exits, THE PDF_Exporter SHALL close the Headless_Browser on every exit path, including errors and the overall timeout.
17. IF the overall run exceeds the configured timeout, THEN THE PDF_Exporter SHALL stop, close the Headless_Browser, and exit with a non-zero code.
18. THE PDF_Exporter SHALL write its logs to the Tmp_Dir and SHALL write no file to the C: drive.
19. THE frontend project SHALL declare `marked` and `mermaid` as devDependencies with exact version pins confirmed on npm, and decision record `mindmate/docs/decisions/0007-frontend-experience.md` SHALL give a one-line reason for each.
20. THE frontend source under `mindmate/frontend/src/` SHALL contain no import of `marked`, `mermaid`, or the PDF_Exporter.
21. WHEN `vite build` runs after the change, THE production bundle SHALL pass `scripts/check-dist.mjs` and `scripts/check-budget.mjs --strict` with the same results as before the change.
22. WHEN `npm audit` runs after the change, THE audit result SHALL report 0 vulnerabilities.
23. THE frontend `package.json` SHALL contain an npm script named `docs:pdf` that runs the PDF_Exporter.
24. THE Doc_Updater SHALL commit the generated PDFs unless a PDF is larger than 25 MB, and SHALL report the size of every PDF.
25. WHEN the export finishes, THE Doc_Updater SHALL report the page count of every PDF and SHALL confirm that each PDF has more than one page.
26. THE Doc_Updater SHALL confirm the cover page and the table of contents by viewing the first two pages of one PDF as images, and SHALL confirm a rendered Mermaid diagram by viewing at least one diagram page as an image.
27. THE PDF_Exporter SHALL start no dev server and SHALL be run without npx.
28. THE Doc_Updater SHALL change no file under `mindmate/frontend/src/` and no Source_Doc content for this requirement.
