# MindMate AI: Master Technical Documentation

**Project:** MindMate AI: An Emotion-Aware Multilingual Conversational AI Companion for Personalized Mental Wellness Support
**Institution:** Department of Information Technology, The University of Haripur (Final Year Project)
**Document date:** 2026-12-16. Evidence was collected from the repository at commit `586d318` plus a live re-run of the test suites on that date. **Progress update (Phase B):** sections 1.2, 2.4, 2.5, 4.2, 4.5, 4.7, 5.3, 8.1 and the status rows in 2.3 were updated against HEAD `6ecea69` with fresh test runs (backend 383 passed, frontend 48 passed). **Progress update (Phase C):** sections 1.2, 2.1 to 2.6, 3.3 to 3.5, 3.7, 3.8, 3.10, 3.11, 4 (diagram list), 4.2, 4.4, 4.5, 5.1, 5.6, 5.8, 5.9, 6, 7, 8.1, 8.9, 8.10 (new), 9 and 10.1 to 10.7 were updated against HEAD `4a64397` with fresh runs (backend 731 passed, 0 skipped; frontend 48 passed; ruff and ESLint clean). Sections not named in either update still describe the 2026-12-16 state, and counts labelled with an older commit are kept as records of that commit. **Progress update (frontend, docs task 3):** sections 1.2, 2.3 to 2.6, 3.4, 4.1, 4.2, 4.8, 5.6, 6, 7, 8.1, 8.9, 9 and 10.3 to 10.5 were updated against HEAD `ec26418` (the frontend final checkpoint). Test counts for that update are read from `docs/eval_reports/frontend_traceability.md` and decision `0007`, which record the runs at the checkpoint (backend 749 passed, 0 skipped; frontend 435 passed); this documentation update re-ran no tests.
**Companion documents (same folder):** `MindMate_AI_Architecture_Diagrams.md`, `MindMate_AI_Implementation_Roadmap.md`, `MindMate_AI_Viva_Question_Bank.md`. This master document is the reference; the others expand on it and must not contradict it.

## How to read this document

Every claim about the system carries one of these labels:

| Label | Meaning |
|---|---|
| **IMPLEMENTED** | Code exists, it is wired into the running path, and an automated test or a recorded run proves it works. |
| **PARTIAL** | Code exists but is incomplete, not wired in, or depends on content or services that are missing. |
| **PLANNED** | Designed and agreed (in `mindmate/docs/MINDMATE_MASTER_PLAN.md` or a spec), but no code yet. |
| **PROPOSED** | An option described here for discussion; not agreed and not built. |
| **UNVERIFIED** | Could not be confirmed from code, tests or a recorded measurement. |

File references use `path:line Name` (for example `backend/app/chat/orchestrator.py:88 respond`). Paths are relative to `mindmate/` unless they start with `.kiro/` or the repository root.

---

# 1. Project Foundation and Research

## 1.1 The real-world problem

Students and young professionals commonly face stress, low mood, loneliness and academic pressure. Many do not seek help because of stigma, cost, limited access to services, or difficulty putting feelings into words. General-purpose chatbots respond to each message in isolation, act on guesses about how the user feels as if they were facts, rarely support Roman Urdu (Urdu written in Latin letters, the dominant way Pakistani users type informally), and let the same language model that writes the reply also decide whether the user is in danger. When that model fails, safety fails silently with it.

MindMate addresses a narrower, defensible problem: **a non-diagnostic companion that helps a user reflect, in English or Roman Urdu, where every interpretation of the user is uncertain, explainable, correctable, and separated from safety decisions.** It is a self-reflection tool. It does not diagnose, name conditions, give medication or treatment advice, or claim to replace professional care.

## 1.2 Objectives (from `docs/proposal/MindMate_AI_Final_Proposal.md`, section 3, with today's status)

| # | Objective | Status today |
|---|---|---|
| 1 | Warm, human conversation in English and Roman Urdu | **PARTIAL**: conversation layer implemented; live LLM replies currently blocked by the free provider (section 3.10) |
| 2 | Transformer emotion detection with calibrated confidence | **PARTIAL**: English IMPLEMENTED and evaluated; Roman Urdu PLANNED |
| 3 | Route low-confidence cases to "clarify" instead of guessing | **IMPLEMENTED** (threshold 0.55 is a placeholder; tuning PLANNED) |
| 4 | Strategy chosen by an auditable decision table | **IMPLEMENTED** |
| 5 | Self-discovery: nuances and patterns offered as questions with evidence | **PARTIAL**: the backend is IMPLEMENTED since Phase C (patterns come from stored per-message evidence, are offered as hedged questions with the user's own words, and the user can reject one through the API; sections 3.4 and 8.10). The frontend now has a Patterns screen and an insight card in Talk with a "That's not right" button (commits `42d5ad7`, `093fec3`, `9d838c6`); no live-backend browser run is recorded (UNVERIFIED). Not done: topic cues, concerns and alternatives are drafts PENDING HUMAN REVIEW; no Roman Urdu pattern insight until a Roman Urdu emotion model exists; real-user performance is unmeasured |
| 6 | Mood tracking, user-visible memory, consent, export and delete | **PARTIAL**: JWT login, Postgres persistence with RLS, stored consent, export and delete via the Admin API are implemented and tested; a live Supabase run is UNVERIFIED (commits `85cff6c` to `7050cb6`) |
| 7 | Independent safety layer the LLM cannot control | **PARTIAL**: mechanism implemented; crisis phrases and helplines not yet written by humans |
| 8 | Per-language evaluation with 95% confidence intervals | **PARTIAL**: English emotion evaluated; pattern detection evaluated per language on synthetic users only (section 8.10); everything else PLANNED |
| 9 | Voice input | **PLANNED** (lowest priority, optional) |

## 1.3 Existing solutions and the research gap

General companion chatbots and wellbeing apps tend to share four weaknesses that MindMate is designed against. These are observations of common design patterns; a formal literature comparison is still to be written by the team (Chapter 2 of the thesis), so no specific product is named here.

1. **Uncertainty is hidden.** A classifier's guess about emotion is turned into a confident reply. MindMate calibrates the model's confidence and asks a clarifying question when confidence is low (section 3.6).
2. **Strategy is improvised by the LLM.** The model decides how to respond. MindMate chooses the response strategy and the dialogue act from versioned YAML decision tables, so every decision can be audited (sections 3.5 and 3.7).
3. **Safety depends on the generator.** MindMate's safety package cannot import the LLM module, enforced by a test that parses the code (section 5.6).
4. **Roman Urdu and per-language evaluation are neglected.** MindMate keeps English and Roman Urdu evaluation separate and never reports a pooled score (section 8).

**The research gap MindMate targets:** a wellbeing conversational system in which (a) emotional interpretation is calibrated and uncertainty-gated, (b) strategy selection is explicit data rather than model behaviour, (c) safety is architecturally independent of generation, and (d) English and Roman Urdu are evaluated separately with stated intervals.

**Defensible novelty claim.** Phrase it as: *"In the sources we reviewed, we did not find a system that combines these four properties for English and Roman Urdu."* Do not claim to be the first in the world; that needs a systematic literature review the team has not yet completed. Each individual technique (temperature scaling, decision tables, keyword safety lists, PII masking) is established; the contribution is the combination and its evaluation in this setting.

## 1.4 Target users, scope and use cases

**Target users:** university students and young professionals in Pakistan who write in English or Roman Urdu and want a private space to reflect.

**In scope (thin slice):** safety layer; language identification and Roman Urdu normalisation; emotion classification with calibration; uncertainty gate; YAML decision tables; constrained LLM reply with output validator and template fallback; consent; user-visible memory; export and delete; mood log and trend; the conversational intelligence layer (added later by the owner).

**Optional (only after the core is finished):** retrieval-augmented generation (RAG), journaling, cognitive-distortion tagger, voice.

**Out of scope:** clinical diagnosis, condition labels, trauma inference, treatment or medication advice, native mobile apps, Urdu script.

**Main use cases:**
1. A user opens the chat; MindMate starts with a thoughtful topic, not "How are you feeling?".
2. A user discusses an idea or an experience; MindMate responds to their actual point, with at most one question.
3. A user expresses an emotion; MindMate detects it with a calibrated confidence and chooses to reflect, support, or ask for clarification.
4. A user repeats an all-or-nothing statement ("everyone always ignores me"); MindMate gently offers another perspective, at most once in four turns.
5. A user expresses crisis content; MindMate returns a fixed, human-written response with helplines, and the LLM is not called. (Mechanism IMPLEMENTED; content PLANNED.)
6. A user logs mood, reviews memory, exports or deletes data.

## 1.5 Why MindMate differs from a conventional chatbot

A conventional chatbot sends the user's text to an LLM and returns whatever comes back. MindMate wraps the LLM in deterministic, testable stages: safety first, then language and emotion with calibrated confidence, then rule-based strategy and dialogue-act selection, then a prompt that treats user text as untrusted data, then an output validator and repetition and mood guards, then a safe template if anything fails. The LLM only writes wording. It never decides safety, strategy, or what MindMate believes about the user.

---

# 2. Complete Implementation Audit

## 2.1 How this audit was done

- Read the source of every backend module, the frontend, the SQL migration, configuration files, notebooks, datasets metadata and documents.
- Re-ran the test suites on 2026-12-16 with the LLM key blocked: **backend 270 passed** (`pytest -q`), **ruff: all checks passed**. One earlier run the same day reported 4 errors in the live-database (RLS) tests; rerunning them alone twice gave 4 passed each time. The machine's C: drive was found completely full (0.00 GB free), which most likely caused the intermittent failure. Status: **IMPLEMENTED, intermittently UNVERIFIED on a full disk**.
- **Frontend:** 20 tests passed, ESLint and TypeScript clean at commit `586d318` (verified 2026-12-15). Re-running on 2026-12-16 failed with `ENOSPC: no space left on device` before any test ran, so today's frontend status is **UNVERIFIED (environment, not code)**.
- **Fresh runs at HEAD `6ecea69` (Phase B update):** backend `pytest -q`: **383 passed**, 1 warning (a pytest cache permission warning, not a test failure). Frontend `vitest run`: **48 passed** in 6 test files. Ruff and ESLint were not re-run for that update (UNVERIFIED there); the next bullet is the current state.
- **Fresh runs at HEAD `4a64397` (Phase C update):** backend `pytest -q -rs`: **731 passed**, 0 failed, 0 skipped, no warnings, in 153 s (61 test files). The Postgres-backed tests ran against an ephemeral Postgres with an auth shim, not a live Supabase project. Frontend `vitest run`: **48 passed** in 6 test files. Backend `ruff check --no-cache .`: all checks passed. Frontend `eslint .`: no findings (exit code 0). The TypeScript type check, the frontend build, `pip-audit` and `npm audit` were not re-run for this update (UNVERIFIED).
- **Frontend final checkpoint, HEAD `ec26418` (read from `docs/eval_reports/frontend_traceability.md` and decision `0007`; not re-run for this documentation update):** backend `pytest -q -rs`: **749 passed**, 0 failed, 0 skipped (after two test-infrastructure fixes; the first run had 711 passed, 1 failed and 37 errors because the `anon` role was missing in the test database). Frontend `vitest run --maxWorkers=2`: **435 passed** in 44 files. `eslint .` and `tsc -b`: exit 0. `vite build`, `check-dist.mjs` and `check-budget.mjs --strict`: ok after the owner approved a new budget (see section 4.1.1). `npm audit`: 0 vulnerabilities. Backend `ruff check` on `app`, `tests` and `tools/export_api_contract.py`: clean; older scripts in `tools/` still have 5 E501 findings. The 88-capture screenshot matrix: all captures `ok`.
- Size (2026-12-16, before Phase B): backend application code 2,560 lines of Python, backend tests 1,947 lines, frontend 1,146 lines of TypeScript/TSX.

## 2.2 Repository layout (actual)

```
mindmate/
  backend/   FastAPI app (app/), YAML config (config/), tests (61 test files), tools/
  frontend/  React + Vite + TypeScript, Tailwind, TanStack Query, react-i18next, MSW
  ml/        data/ (datasets + preparation), models/ (fetch + manifests), eval/ (evaluation), export/ (gitignored model files), notebooks/
  supabase/  migrations/ (20250101000000_init_schema.sql, 20261227000000_analyses_provenance.sql, 20270101000000_phase_c_reasoning.sql)
  docs/      master plan, data manifest, decisions, eval reports, proposal, defense/ (this folder)
.kiro/      specs and steering rules used for spec-driven development
```

## 2.3 What is implemented, and how it works

### Request pipeline: `backend/app/chat/orchestrator.py:295 respond`
One function runs every message through, in this exact order. Phase C extended steps 5 to 9 and 11. The chat route (`backend/app/api/chat.py:256 chat`) loads the user's stored evidence (last 90 days, at most 2000 rows), the stored corrections and the mood points, and passes them as `evidence_history`, `rejected_keys` and `mood_points`; `respond` then runs the Phase C form. If loading fails, the route answers without pattern insights. A direct call to `respond` without `evidence_history` runs the Phase B form unchanged, including the older `detect_patterns` over client-sent history.
1. `normalize(user_text)` and `identify(user_text)` (language).
2. **Safety:** `check_crisis(normalized)`; on a match, return `build_fixed_response(...)` immediately. The LLM is never reached on this path, and no evidence item, frame or trace is created.
3. **Emotion:** `classifier.predict(user_text, language=...)` with the long-lived classifier from `get_classifier()`. The model receives the raw text because it was evaluated on raw text. A missing model raises `ModelNotAvailable`, which sets confidence to 0.0 and leaves the emotion distribution null.
4. **Nuances:** `tag_nuances(emotion, normalized, language)` when an emotion is known.
5. **Evidence and analysis (Phase C, S2 to S4):** build this message's `EvidenceItem` (topic keys, calibrated distribution, UTC day, no text). Over the stored evidence plus this item compute the recurrence insights (S3), the Mann-Kendall mood trend (S3) and the concern ranking (S4). Stored corrections are merged with the client's `dismissed_insights`.
6. **Strategy (S5):** `load_engine().decide(ReasoningInput(...))` from `config/reasoning_rules.yaml` (`reasoning-rules-0.2.0`). The input now also carries `pattern_available`, `concern_available`, `concern_ambiguous` and `trend`; their defaults reproduce version 0.1.0.
7. **Patterns:** when the strategy is reflect or support, the Phase C insights are offered. The older `detect_patterns(...)` over client-sent history runs only on the Phase B form (no evidence history given).
8. **Dialogue state and act:** `build_state(...)`, `extract_features(...)`, `choose(...)` from `config/dialogue_acts.yaml`. An act that forbids a question (`summarize`, `offer_guidance`, or `discuss` answering a direct question) drops the pattern question for that turn.
9. **Frame and prompt:** `build_frame(...)` builds the `ReasoningFrame` (none for crisis), the only psychology content passed on. `build_prompt(..., frame=frame)` adds the act guide, recent turns as untrusted data, and the user message in its own delimited block.
10. **LLM:** `gateway.complete(prompt)`; failure returns an empty draft.
11. **Validation:** with a frame, `validate_reply(draft, language, frame)` checks the hard rules and the grounding checks. A hard violation returns the template at once. A grounding failure, or a repetitive or uninvited mood-question draft, gets one regeneration with a stricter instruction (the budget is at most two LLM calls per message), and a second failure returns `neutral_fallback_template`. Without a frame, `validate_or_fallback(...)` and the repetition and mood-question guard work as in Phase B.
12. Return `ChatResult` with `reply`, `strategy`, `emotion`, `confidence`, `dialogue_act`, `nuances`, `insights`, a `provenance` dictionary of every component version and, in Phase C, the `frame`, the `reasoning_trace` and this message's `evidence_item`. The route then stores the analysis with its trace and the evidence item.

### Component inventory with evidence

| Component | Evidence | What it does | Status |
|---|---|---|---|
| Roman Urdu normaliser | `backend/app/language/normalizer.py:62 normalize` | NFKC, lowercase, strip punctuation (keep apostrophes), collapse 3+ repeated letters to 2, map a 16-entry spelling-variant table (`nhi` to `nahi`) | IMPLEMENTED (9 tests) |
| Language identifier | `backend/app/language/identifier.py:57 identify` | Urdu-script ratio, then Roman Urdu function-word density; returns `en` or `roman_ur` with a heuristic confidence | IMPLEMENTED; accuracy UNVERIFIED (not measured) |
| Crisis detector | `backend/app/safety/detector.py:28 check_crisis`, `lexicon.py:20 load_crisis_lexicon` | Substring match against `backend/lexicons/crisis_lexicon.json` | PARTIAL: file does not exist, so it never fires |
| Crisis response | `backend/app/safety/detector.py:35 build_fixed_response` | Fixed prefix plus helplines passed in | PARTIAL: `/v1/chat` passes no helplines |
| Safety independence | `backend/tests/test_safety_no_llm_import.py`, `backend/tests/test_no_llm_import_scan.py` | AST check that `app.safety` never imports `app.llm`; a second AST scan covers `app/safety`, `app/validator` and `app/reasoning`, resolves relative imports (`from .. import llm`) and shows on fixtures that it catches each of five import forms. Dynamic imports (`importlib`) are out of scope of both | IMPLEMENTED (2 and 25 tests) |
| English emotion model | `backend/app/emotion/classifier.py:70 EnglishGoEmotionsAdapter`, `:200 EmotionClassifier`, `:253 get_classifier` | int8 ONNX RoBERTa (GoEmotions, 28 labels), CPU, one shared session | IMPLEMENTED (17 inference tests incl. real model) |
| Calibration | `backend/app/emotion/calibration.py:46 core_log_odds`, `:67 calibrate` | 28 sigmoids aggregated to 5 core log-odds, then softmax with temperature 1.706 | IMPLEMENTED; evaluated (section 8.2) |
| Roman Urdu emotion | registry in `classifier.py` | raises `ModelNotAvailable` | PLANNED (conversion notebook not yet created) |
| Nuance tagger | `backend/app/emotion/nuance.py:38 tag_nuances`, `config/emotion_taxonomy.yaml` | whole-word marker match for 17 finer feelings under 5 core emotions | IMPLEMENTED (6 tests); the Roman Urdu marker words are a project draft, marked PENDING HUMAN REVIEW since task 12 |
| Strategy decision table | `backend/app/reasoning/engine.py:60 ReasoningEngine`, `config/reasoning_rules.yaml` (`reasoning-rules-0.2.0`) | first-match rules: crisis, low confidence to clarify, ambiguous concern to clarify, distress to reflect, positive to support; also accepts the conditions `pattern_available`, `concern_available`, `concern_ambiguous` and `trend_in` | IMPLEMENTED (21 tests); crisis rule unreachable via pipeline (handled earlier) |
| Pattern detector (Phase B form) | `backend/app/longitudinal/patterns.py:100 detect_patterns` | topic keyword + difficult emotion in 2+ user turns gives a hedged question with evidence; dismissed keys suppressed | IMPLEMENTED at unit level; `respond` uses it only when no stored evidence is passed, and the chat route no longer passes client history to it; superseded by the Phase C rows below |
| Mood trend | `backend/app/longitudinal/trend.py:17 compute_trend`, `:56 classify_trend` | per-day mean of 1-5 mood ratings; Mann-Kendall label `rising`, `falling` or `not_enough_evidence` over the last 30 days (placeholder) with Sen's slope | IMPLEMENTED (`classify_trend` 8 tests, API 10 tests); no screen shows the label |
| Evidence, S2 (Phase C) | `backend/app/reasoning/evidence.py:112 build_evidence`, `config/pattern_topics.yaml` | one `EvidenceItem` per non-crisis message: topic keys (whole-word marker match, 6 everyday topics), calibrated 5-label distribution (null when no model), UTC day, language, versions; never the message text | IMPLEMENTED (9 tests); topic cues are a draft PENDING HUMAN REVIEW |
| Pattern policy (Phase C) | `backend/app/reasoning/policy.py:63 load_policy`, `config/pattern_policy.yaml` (`pattern-policy-0.2.0`) | every statistical threshold in one versioned file, validated on load; a missing or invalid file gives no insights and trend `not_enough_evidence` | IMPLEMENTED (34 tests); every value is a placeholder awaiting owner and supervisor approval |
| Statistics (Phase C) | `backend/app/longitudinal/stats.py` | tie-corrected Mann-Kendall, Sen slope, Beta posteriors, seeded Monte Carlo `P(theta_t > theta_i)`, Dirichlet means and credible intervals, Wilson interval; standard library only | IMPLEMENTED (14 tests: hand-computed values and smoke tests) |
| Recurrence insights, S3 (Phase C) | `backend/app/reasoning/insights.py:186 score_candidates`, `:256 select_insights`, `:315 detect_pattern_insights` | Beta-Binomial comparison of the emotion rate among messages with a topic and among the other messages, two priors, spread gates, Bonferroni-style corrected threshold, at most 2 insights | IMPLEMENTED (37 tests); evaluated on synthetic users only (section 8.10) |
| Concern ranking, S4 (Phase C) | `backend/app/reasoning/concerns.py:205 rank_concerns`, `config/concerns.yaml`, `config/alternatives.yaml` | Dirichlet(1 + N) over a closed, non-clinical list of 7 concerns, credible intervals, ambiguity flag, 2 to 3 alternatives per concern and language | IMPLEMENTED (27 tests); ontology and alternatives are drafts PENDING HUMAN REVIEW |
| ReasoningFrame and trace (Phase C) | `backend/app/reasoning/frame.py:34 ReasoningFrame`, `:50 ReasoningTrace` | typed object that is the only psychology content passed to the prompt; JSON audit record stored in `analyses.reasoning_trace`, never with message text | IMPLEMENTED (12 tests, plus 21 orchestrator tests) |
| Dialogue state | `backend/app/chat/dialogue.py:99 build_state` | topics, consecutive topic turns, assistant questions, mood-question history | IMPLEMENTED (7 tests) |
| Dialogue-act table | `backend/app/chat/acts.py:134 ActEngine`, `config/dialogue_acts.yaml` | 7 rules choosing discuss, offer_guidance, summarize, challenge_gently, reflect, ask_one_question | IMPLEMENTED (15 tests) |
| Persona and prompt | `backend/app/chat/persona.py:225 build_prompt` (`persona-0.3.0`) | hard rules, act guidance, untrusted conversation block; given a `ReasoningFrame`, the strategy, emotion, possible feelings (printed as unconfirmed) and pattern are read from the frame only | IMPLEMENTED (18 tests) |
| Repetition guard | `backend/app/chat/repetition.py:80 is_repetitive` | word 3-gram containment and repeated-question Jaccard | IMPLEMENTED (6 tests) |
| Opener | `backend/app/chat/opener.py:43 choose_opener`, `config/opener_seeds.yaml`, `POST /v1/chat/opener` | one of four owner-written English openings; Roman Urdu returns null | IMPLEMENTED (10 tests) |
| Quality metrics and harness | `backend/app/chat/quality.py`, `backend/tools/dialogue_scenarios.py` | question count, mood questions, repetition, language match over 16 scripted scenarios | IMPLEMENTED (7 tests; stub run 16/16) |
| LLM gateway | `backend/app/llm/gateway.py:39 LlmGateway` | PII masking, retry with exponential backoff, model name from config | IMPLEMENTED (5 tests) |
| OpenRouter provider | `backend/app/llm/openrouter.py:41 make_openrouter_provider` | model fallback chain on 404/429/502/503, `data_collection: deny` | IMPLEMENTED (17 tests, mocked); second in the chain; free models returned 429/404 in 2026-12 (historical) |
| Cloudflare provider and chain | `backend/app/llm/cloudflare.py make_cloudflare_provider`, `backend/app/llm/chain.py make_chain_provider`, `backend/app/api/chat.py get_gateway` | Cloudflare Workers AI first (only if account id and token are set), then OpenRouter (only if the key is set), else templates; commit `d6db965`, decision `0003` | IMPLEMENTED (`test_cloudflare_provider.py`, `test_llm_chain.py`, mocked; 30 passed in a fresh filtered run); live Cloudflare call UNVERIFIED (no credentials configured, live check not run) |
| PII masking | `backend/app/llm/pii.py:19 mask_pii` | masks emails, http(s) URLs, phone-like digit runs | IMPLEMENTED (names and addresses not masked) |
| Output validator | `backend/app/validator/output_validator.py:96 validate_reply`, `grounding.py`, `roman_ur_patterns.py` (`output-validator-0.2.0`) | regexes compiled with `re.DOTALL` for diagnosis, medication and unstated cause; given a frame, a grounding check (`ungrounded_claim`, `missing_question`, `missing_alternative`); a loader for Roman Urdu patterns (`config/validator_roman_ur.yaml`) that names an invalid regex | IMPLEMENTED (15 + 11 + 10 tests); the Roman Urdu pattern lists are empty and PENDING HUMAN REVIEW, so Roman Urdu drafts get only the English hard-rule patterns and the grounding checks; the trace records `roman_ur_patterns_loaded` false |
| Chat API | `backend/app/api/chat.py:256 chat`, `:111 split_history` | history with roles and acts, untrusted values coerced, returns `dialogue_act`; loads the user's stored evidence (last 90 days, at most 2000 rows), corrections and mood points, stores the analysis with its `reasoning_trace` and, for a non-crisis message, one evidence item; a load failure answers without insights | IMPLEMENTED (8 contract tests, 16 Phase C route tests) |
| Insights API (Phase C) | `backend/app/api/insights.py`, `backend/app/api/stored_history.py` | `GET /v1/insights` recomputes the current pattern insights from stored evidence, each with the day and a short snippet of the user's own message; `POST /v1/insights/{key}/correction` stores "that's not right" (idempotent, no reason, 422 for an unknown key); both behind the consent gate | IMPLEMENTED (31 tests); no frontend screen uses it yet |
| Mood, memory, consent, export, delete APIs | `backend/app/api/mood.py`, `memory.py`, `consent.py`, `data_rights.py` | CRUD behind `get_current_user_id` (Bearer JWT); `GET /v1/mood/trends` also returns an optional Mann-Kendall `trend` object; export and delete cover `evidence_items`, `insight_corrections` and `reasoning_trace`; `PostgresRepository` when `SUPABASE_DB_URL` is set, `InMemoryRepository` only when `APP_ENV=development` | IMPLEMENTED against mocks and an ephemeral Postgres; live Supabase run UNVERIFIED (commits `85cff6c`, `acde7a0`, `1d94318`, and `eb32844`, `4a7cb9e` for Phase C) |
| Database schema with RLS | `supabase/migrations/20250101000000_init_schema.sql`, `20270101000000_phase_c_reasoning.sql` | 11 tables (9 in the init migration, plus `evidence_items` and `insight_corrections` in Phase C), RLS on all, cascade delete; `analyses.reasoning_trace jsonb` | IMPLEMENTED in SQL (static: `test_migration_schema` 8, `test_phase_c_migration` 10; ephemeral Postgres: `test_rls_isolation` 4, `test_rls_phase_c` 5); wired: `backend/app/db/postgres.py PostgresRepository` queries it under `SET LOCAL ROLE authenticated` (commit `acde7a0`; Phase C: migration in `9363821`, Postgres repository in `028e9a5`); live Supabase run UNVERIFIED |
| Synthetic evaluation (Phase C) | `ml/eval/synthetic_history.py`, `ml/eval/synthetic_eval.py`, `docs/eval_reports/synthetic_patterns.md` | seeded synthetic users with injected patterns and controls; recall and false-insight rates per language with Wilson intervals for four combinations of counting unit and multiplicity | IMPLEMENTED (13 tests); synthetic data only (section 8.10) |
| Frontend Talk (chat) | `frontend/src/chat/` (`ChatScreen.tsx`, `Composer.tsx`, `CrisisReply.tsx`, `WhyThisReply.tsx`) | opener, notebook-style messages, last 10 turns with acts, a "Why this reply?" disclosure in plain hedged words (never a confidence number or a raw label), insight cards, a chat session kept in memory only (cleared on sign-out and deletion), thinking, error, 429 and offline states, and a crisis reply container | IMPLEMENTED (tests in `chat/`; 435 frontend tests in all, `docs/eval_reports/frontend_traceability.md`); not seen against a live backend by a person, UNVERIFIED |
| Login and consent | `frontend/src/auth/` (`LoginScreen.tsx`, `AuthProvider.tsx`, `supabase.ts`), `frontend/src/consent/`, `frontend/src/shell/` | Supabase sign-in (commit `7050cb6`), redesigned login (`b6cb16d`); layered consent with equal-weight Accept and Not now, copy matched to what the code masks (`9cd6eba`); Bearer token sent by `api/client.ts`; 403 `consent_required` returns the user to the consent screen | IMPLEMENTED (tests in `auth/` and `consent/`); no live Supabase sign-in recorded, UNVERIFIED |
| Other screens (Sukoon) | `frontend/src/mood` (Check-in), `insights` (Patterns), `dashboard` (Trends), `memory` (What I remember), `settings`, `help`, `shell`, `theme`, `i18n` | Check-in with a five-point labelled scale (`bcc55bb`), Patterns (`093fec3`), Trends with a hedged Mann-Kendall sentence and a lazy chart (`440a2e4`), What I remember with inline edit and two-step delete (`8d31d8a`), Settings with language, theme, export and typed-confirm delete (`d322c3c`), Help now from `crisis_resources` only (`d322c3c`, `2ab163b`) | IMPLEMENTED (screen tests, `a11y/a11y.test.tsx`, 88-capture harness); the Roman Urdu UI strings are PENDING HUMAN REVIEW (247 keys, `docs/roman_urdu_ui_review.md`) |
| Frontend safety UI | `frontend/src/chat/CrisisReply.tsx`, `frontend/src/help/`, `GET /v1/crisis-resources` in `backend/app/api/crisis.py` | a crisis reply shows only the backend's fixed text and the real resources; never an insight card or an explanation; `help/noInventedContacts.test.ts` and `backend/tests/test_no_invented_contacts.py` fail on an invented phone number, foreign URL or helpline wording (commits `793cc14`, `2ab163b`, `f994574`) | IMPLEMENTED; the `crisis_resources` table has no rows in any migration, so no helpline is shown yet |
| Screenshot harness and contract check | `frontend/scripts/screenshots.mjs`, `frontend/src/api/contract/` (OpenAPI snapshot), `backend/tests/test_api_contract_snapshot.py`, `frontend/scripts/check-dist.mjs`, `check-budget.mjs` | 88 captures (themes, languages, phone and desktop) with contrast, 24x24 target, overflow, layout-shift and console checks; mocks validated against the backend contract; production `dist` must contain no mock worker | IMPLEMENTED (commits `811682a`, `c4ae3ca`); the scripts in `frontend/scripts/` have no tests of their own and CI does not run them |
| Datasets | `ml/data/prepare_datasets.py`, `ml/data/processed/stats.json` | GoEmotions (en) and RUEmoCorp (roman_ur) mapped to 5 labels, frozen test sets with sha256 | IMPLEMENTED (hashes re-verified) |
| English evaluation | `ml/eval/emotion_eval.py`, `docs/eval_reports/emotion_en.md` | metrics with intervals on the frozen test split | IMPLEMENTED |
| CI | `.github/workflows/ci.yml` | ruff, pytest, pip-audit, eslint, vitest, build, npm audit, gitleaks | IMPLEMENTED as configuration; run results not recorded in the repo (UNVERIFIED) |

## 2.4 Partial, missing and broken items

| Item | Status | Problem | Consequence |
|---|---|---|---|
| LLM replies | PARTIAL | Provider chain (Cloudflare Workers AI, then OpenRouter free chain, then templates) is coded and mocked-tested; no live reply has been verified. OpenRouter free models returned 429/404 on 2026-12-15 and again in a 2026-12 probe (decision 0003) | Replies are templates unless a provider answers; live Cloudflare call UNVERIFIED; real conversation quality is unmeasured |
| Crisis content | PARTIAL | `backend/lexicons/` holds no lexicon file and no migration inserts a `crisis_resources` row. The delivery path is built: the chat reply carries active resources, `GET /v1/crisis-resources` is public, and the frontend shows only backend text and real resources | Safety layer cannot trigger and no helpline can be shown until people write and review the content |
| Login and persistence | PARTIAL | Done: JWT verification, `PostgresRepository`, stored conversations, messages and analyses. Not done: memory tiers (only flat `memory_items`), live Supabase test (UNVERIFIED) | Data survives restarts only against a real database; memory tiers do not exist |
| Consent enforcement | IMPLEMENTED | Server returns 403 `consent_required` before chat unless the latest `data_processing` consent is unrevoked (`backend/app/api/deps.py require_consent`) | None known; live Supabase check UNVERIFIED |
| Roman Urdu emotion | PLANNED | Model not converted | Roman Urdu messages always get "clarify" |
| Clarify threshold | PARTIAL | `config/thresholds.yaml` `clarify: 0.55` is a placeholder | Not yet tuned on validation |
| Psychological reasoning on stored history | PARTIAL: core path IMPLEMENTED (Phase C, section 3.4) | Evidence store, recurrence, trend, concern ranking, decision table 0.2.0, ReasoningFrame, grounding check, trace and insights API are built and tested. Open: the topic cues, concern ontology, alternatives and Roman Urdu validator patterns are drafts PENDING HUMAN REVIEW; every policy value is a placeholder; 27 optional property-test entries are deferred; tested on synthetic users only | Real-user performance is unmeasured; a Roman Urdu message has no emotion distribution while the Roman Urdu model is missing, so no Roman Urdu pattern insight can appear yet |
| Frontend gaps (traceability) | PARTIAL | `docs/eval_reports/frontend_traceability.md` lists criteria with no test (for example 1.2, 1.9, 3.2, 3.3, 8.2 to 8.5, 14.1, 14.2, 16.7, 18.2, 18.7, 29.3, 29.5, 29.6), criteria the code does not meet yet (the crisis loader with a 60-second cache, stale fallback and 503 answer, requirements 12.5 to 12.8; gzip budget measurement and the manifest in 30.4 and 30.8; `tsconfig.test.json` in 31.2) and two tests that contradict a criterion (9.5 `dismissed_insights`, 25.7 focus after deleting the last memory item) | Examiners may ask for these; we state them first. The table is a reading of the tests, not a coverage measurement |
| Roman Urdu UI wording | PARTIAL | 247 locale keys are listed for human review (`docs/roman_urdu_ui_review.md`, `frontend/src/i18n/locales/_review.roman_ur.json`); no reviewer is recorded | The Roman Urdu interface text is a machine-assisted draft until a person reviews it |
| Initial JavaScript size | PARTIAL | initial JS is 471,317 B (about 157 kB gzip), above the 130 kB target; the owner approved a budget of 518,000 B (decision `0007`) | Slower first load on a poor connection; the entry file itself is 60,496 B |
| Cognitive-distortion detection | PARTIAL / PLANNED | Only an overgeneralisation cue list ("always", "never", "everyone") triggers `challenge_gently` | No distortion tagger |
| RAG and embeddings | PLANNED (optional) | No code, pgvector unused | No knowledge grounding |
| 100+ feeling vocabulary | PLANNED | Human-authored content not written | Only 17 nuances exist |
| Roman Urdu output validation | PARTIAL | The loader, schema and tests exist, but the Roman Urdu pattern lists are empty (PENDING HUMAN REVIEW); Roman Urdu drafts get only the English hard-rule patterns, the grounding check and the question check | A diagnosis written only in Roman Urdu words would probably not be caught (UNVERIFIED: not red-teamed) |
| Deployment | PLANNED | No Dockerfile, no hosting | Not deployable yet |

## 2.5 Feature completion matrix and percentage

The percentage is a **weighted estimate**, not a measurement. Weights reflect each part's effort and importance to the FYP.

| Area | Weight | Done | Points | Status |
|---|---|---|---|---|
| Datasets and frozen test sets | 5 | 100% | 5.0 | Completed |
| Rule modules (normaliser, language ID, decision table, nuances, validator) | 8 | 90% | 7.2 | Completed |
| Conversational intelligence layer | 10 | 90% | 9.0 | Completed (Roman Urdu wording pending review) |
| Database schema and RLS | 4 | 95% | 3.8 | Completed and wired (live Supabase run UNVERIFIED) |
| Documentation | 3 | 90% | 2.7 | Partial (defense documents and viva pack are current; the thesis chapters are not written) |
| LLM connection | 4 | 70% | 2.8 | Partial (chain Cloudflare, then OpenRouter, then templates is coded and mocked-tested; no live reply verified) |
| Mood, memory, consent, export APIs | 4 | 95% | 3.8 | Mostly done (authenticated, stored, consent-gated; trend label, insights list and corrections added in Phase C; live Supabase UNVERIFIED) |
| Frontend | 8 | 90% | 7.2 | Largely done (all screens, crisis UI, accessibility checks, 435 tests; traceability gaps listed; no live-backend browser run) |
| Safety layer | 8 | 60% | 4.8 | Partial (helplines now reach the user; the lexicon and the resource rows are still missing) |
| Emotion model (English done end to end; Roman Urdu and threshold pending) | 12 | 50% | 6.0 | Partial |
| Evaluation and ablation | 8 | 40% | 3.2 | Partial (English emotion and synthetic pattern evaluation done; the rest PLANNED) |
| Reasoning engine on stored history | 10 | 85% | 8.5 | Core path done and tested (content pending human review, real-user performance unmeasured) |
| Deployment | 4 | 15% | 0.6 | Pending (production build checks exist; no Docker, no hosting) |
| Login, persistence, memory tiers | 12 | 65% | 7.8 | Partial (auth, persistence, consent, rate limit, deletion done; memory tiers not built) |
| **Total** | **100** | | **72.4** | **estimate, about 72%** |

**Arithmetic (Points = Weight x Done).** Datasets 5 x 100% = 5.0; rule modules 8 x 90% = 7.2; conversational layer 10 x 90% = 9.0; schema and RLS 4 x 95% = 3.8; documentation 3 x 90% = 2.7; LLM connection 4 x 70% = 2.8; mood, memory, consent, export APIs 4 x 95% = 3.8; frontend 8 x 90% = 7.2; safety 8 x 60% = 4.8; emotion model 12 x 50% = 6.0; evaluation 8 x 40% = 3.2; reasoning engine 10 x 85% = 8.5; deployment 4 x 15% = 0.6; login, persistence, memory tiers 12 x 65% = 7.8. Sum: 5.0 + 7.2 + 9.0 + 3.8 + 2.7 + 2.8 + 3.8 + 7.2 + 4.8 + 6.0 + 3.2 + 8.5 + 0.6 + 7.8 = **72.4** out of 100. The weights are unchanged and sum to 100 (5 + 8 + 10 + 4 + 3 + 4 + 4 + 8 + 8 + 12 + 8 + 10 + 4 + 12). The total is an estimate, not a measurement. It was 51.7 before Phase B, 61.5 after Phase B, 69.9 after Phase C and is 72.4 after the frontend.

**Why four rows changed in the frontend update (evidence; total 69.9 to 72.4, +1.2, +0.8, +0.3 and +0.2 points):**
- Frontend, 75% to 90% (6.0 to 7.2): the Sukoon redesign ships Login, Consent, Talk, Check-in, Patterns, Trends, What I remember, Settings and Help now (commits `e67d004` to `ec26418`); 435 frontend tests, ESLint and `tsc -b` clean, `npm audit` 0, an 88-capture matrix that passes its checks. Not 100% because: the traceability report lists criteria with no test and criteria the code does not meet; the Roman Urdu UI text is unreviewed; no person has run the app against a live backend and Supabase; initial JS is above its target; no screen reader test is recorded.
- Safety layer, 50% to 60% (4.0 to 4.8): crisis replies now carry active rows from `crisis_resources` (`f994574`), a public `GET /v1/crisis-resources` exists (`backend/app/api/crisis.py`), and the crisis container shows only backend text and real resources (`793cc14`). Not higher because the lexicon and the resource rows are still human work and are absent, so detection cannot trigger and no helpline can appear, and no safety recall has been measured.
- Deployment, 10% to 15% (0.4 to 0.6): the production build has no mock worker (`check-dist.mjs`) and a bundle budget check exists (`check-budget.mjs`, decision `0007`). Not higher because there is no Docker image and no hosting, and the CI workflow does not run these two checks (read from `.github/workflows/ci.yml`). The CI configuration itself already existed and is not counted again.
- Documentation, 80% to 90% (2.4 to 2.7): the four defense documents were brought up to date and a viva preparation pack was added. Not 100% because the thesis chapters are not written.
- This is a judgment, not a measurement. An earlier planning note expected a total near 76; the stated weights and figures give 72.4, and this document uses the arithmetic.

**Why each row changed in Phase C (evidence; total 61.5 to 69.9, +7.0, +1.2 and +0.2 points):**
- Reasoning engine on stored history, 15% to 85% (1.5 to 8.5): the evidence store, the recurrence test (Beta-Binomial, message level, Bonferroni-style correction), the Mann-Kendall trend, the Dirichlet concern ranking, decision table 0.2.0, the ReasoningFrame, the grounding check, the reasoning trace, the insights API and the synthetic evaluation are implemented, wired into `/v1/chat` and tested (commits `9363821` to `4a64397`, decision `0006`, 731 backend tests). Not 100% because: the topic cues, concerns, alternatives and Roman Urdu validator patterns are unreviewed drafts; every policy value is a placeholder; 27 property-test entries are deferred; the only measurements are on synthetic users; and no screen shows insights (that part is counted in the Frontend row, which did not change). The Roman Urdu half also waits for a Roman Urdu emotion model, counted in the Emotion model row.
- Evaluation and ablation, 25% to 40% (2.0 to 3.2): a per-language synthetic pattern evaluation with Wilson intervals and an ablation of counting unit and multiplicity (commits `b4383da`, `922225a`, section 8.10), plus the requirements-to-tests map (`docs/eval_reports/phase_c_traceability.md`, commit `779a310`). This is the most judgmental of the three changes, because it adds one component measured on synthetic data only. Roman Urdu emotion, language ID, gate curves, safety recall, the validator red-team, the trend simulation, conversation quality and the A0 to A3 ablation are not done.
- Mood, memory, consent, export APIs, 90% to 95% (3.6 to 3.8): `GET /v1/mood/trends` returns the Mann-Kendall label (`4a7cb9e`), the insights list and correction endpoints sit behind the consent gate (`eb32844`), and export and delete cover the new tables and the trace (`9363821`, `028e9a5`). Not 100% for the same live-run reason, and memory tiers are counted elsewhere.
- Unchanged in Phase C: Database schema and RLS stays at 95% (two tables and four policies each were added and tested on an ephemeral Postgres, but a live Supabase run is still UNVERIFIED); Frontend stays at 75% (no insights screen, no correction button, no trend display); Login, persistence, memory tiers stays at 65% (`evidence_items` and `insight_corrections` are only a first piece of tier C, with no tier code, no `user_confirmed` status and no confirmation workflow); Documentation stays at 80% (the defense documents are now current, but the thesis chapters are not written).

**Why each row changed in Phase B (evidence; total 51.7 to 61.5):**
- Database schema and RLS, 90% to 95%: `PostgresRepository` now queries it under `SET LOCAL ROLE authenticated` with `request.jwt.claim.sub` set (`backend/app/db/postgres.py`, commit `acde7a0`). Not 100% because no live Supabase run is recorded.
- Mood, memory, consent, export APIs, 70% to 90%: routes require a verified Bearer token, read and write Postgres, and export and delete are complete (commits `85cff6c`, `acde7a0`, `1d94318`). Not 100% for the same live-run reason.
- Frontend, 55% to 75%: Supabase login, stored consent and screens over the real API (commit `7050cb6`), plus a dependency security fix (commit `6ecea69`); 48 tests pass. No reasoning UI and no browser run.
- Login, persistence, memory tiers, 5% to 65%: JWT verification via JWKS, stored conversations, messages and analyses, consent gate, per-user rate limit (`CHAT_RATE_LIMIT_PER_MINUTE`, default 20) and account deletion are done (commits `85cff6c` to `7050cb6`, decision `0004`). Memory tiers are not built: a search of `backend/app` finds no tier code, only the flat `memory_items` table.

**About the 57% figure.** 57% was a projected value for after the remaining emotion steps (Roman Urdu and threshold tuning) and the LLM provider fix. Those are still not done. The rise from 51.7 to 61.5 came from Phase B and the rise from 61.5 to 69.9 from Phase C, not from them.

## 2.6 Contradictions between documents and code

| Document says | Code shows | Resolution |
|---|---|---|
| Root `README.md`: supported "English, Urdu script, Roman Urdu" | Urdu script is out of scope; `identify` routes it to `en` with confidence 0.1 | **Fixed 2026-12-27**: README rewritten (scope, setup, model fetch) |
| Proposal 7.2: pooled XLM-R fine-tuned on both languages | Pre-trained models, one per language (owner decision, no local training) | Proposal needs an update; `.kiro/specs/emotion-model/` is superseded by `.kiro/specs/emotion-pretrained/` |
| Proposal 7.7: provider "Qwen or Llama via Groq" | Cloudflare Workers AI first, OpenRouter free chain second, templates last (`docs/decisions/0003-free-llm-providers.md`, extends 0001) | Proposal out of date |
| Proposal 10: `GET /v1/crisis-resources` implemented | Exists since commit `f994574` and `backend/app/api/crisis.py` (public, per-IP limited, `Cache-Control: max-age=300`); the table has no rows yet | Route done; content missing |
| Proposal 13: "backend 126 tests, frontend 14" | 749 backend and 435 frontend at the checkpoint `ec26418` (731 and 48 at `4a64397`, 383 and 48 at `6ecea69`) | Proposal out of date |
| `.kiro/specs/emotion-model/design.md`: threshold "currently 0.65" | `config/thresholds.yaml` has 0.55 | Old spec is superseded |
| `.kiro/steering/tech.md`: shadcn/ui, supabase-js, Framer Motion | shadcn/ui is not installed; `@supabase/supabase-js` is installed since Phase B (`frontend/package.json`); Framer Motion is used for the motion presets (`motion/`); the Sukoon primitives are hand-written, not shadcn/ui (decision `0007`) | Steering file or frontend needs alignment |
| Owner request: "100 emotions" | 5 core labels drive decisions; 28 English fine labels shown; a 100+ word vocabulary is PLANNED and human-authored | No dataset with 100+ labels was found (largest: GoEmotions 27 + neutral; EmpatheticDialogues 32) |
| `persona.py` system prompt said "like a trusted best friend" | Owner's directive: avoid artificial intimacy | **Fixed 2026-12-27**: now "a warm, thoughtful AI conversation partner ... not a person, a friend, or a clinician" (`persona-0.2.1`) |
---

# 3. AI/ML and Psychological Architecture

This section explains each intelligent component: what it does, the mechanism inside it, the maths where it matters, how it is implemented here, its limits, and the alternatives that were considered.

## 3.1 Emotion detection and classification

**Task.** Given a user's message, estimate how likely each of five core emotions is: `joy`, `sadness`, `fear_anxiety`, `anger`, `neutral` (`backend/app/emotion/__init__.py` `LABELS`). Five labels were chosen because they are reliable enough to drive decisions and map cleanly from both datasets. Finer distinctions are carried separately for display (section 3.1.4).

### 3.1.1 The model (English, IMPLEMENTED)

- **Model:** `SamLowe/roberta-base-go_emotions-onnx`, Hugging Face revision `90ee0c1c4796d370e68968687b8ba51fc11224f4`, MIT licence. It is RoBERTa-base fine-tuned by its author on GoEmotions (58k English Reddit comments, 27 emotions plus neutral). We use the author's int8-quantised ONNX file (125,397,543 bytes). Evidence: `ml/models/en_manifest.json` (file sizes and sha256), `ml/models/fetch_models.py`.
- **Why a pre-trained model:** the owner ruled out local training (CPU-only laptop, limited storage, time). Using a published model with a pinned revision and recorded checksums is reproducible and needs no GPU.
- **Why this one:** it is one of the few published GoEmotions models that ships an int8 ONNX file, so it runs on CPU with ONNX Runtime and no PyTorch. Its 28 labels contain our 5 core labels via the official Ekman grouping.

### 3.1.2 How a transformer classifies text (foundation)

1. **Tokenisation.** Text becomes sub-word tokens using byte-level BPE (`tokenizer.json`), loaded with the `tokenizers` library. Unknown words are split into known pieces, so no word is out of vocabulary. Input is truncated at 128 tokens (`ml/models/en_calibration.json`).
2. **Embedding.** Each token id becomes a 768-dimensional vector, plus a position embedding.
3. **Self-attention.** Each layer lets every token weigh every other token: `Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V`, where Q, K and V are learned projections of the token vectors and `d_k` is the key dimension. This is how "not happy" can be read differently from "happy". RoBERTa-base stacks 12 such layers with 12 heads each.
4. **Classification head.** The vector of the first token goes through a linear layer that outputs one score (logit) per label, here 28.
5. **Quantisation.** int8 quantisation stores weights as 8-bit integers instead of 32-bit floats, about 4x smaller and faster on CPU, with a small accuracy cost that the model's author reports as minor (their measured numbers are on their own split, so for us they are UNVERIFIED; we measure our own in section 8.2).

### 3.1.3 From 28 labels to 5 calibrated probabilities (`backend/app/emotion/calibration.py`)

GoEmotions is **multi-label** (a comment can be both sad and grateful), so the model's outputs are independent sigmoids, not a softmax:

- Fine score for each label f: `s_f = sigmoid(z_f) = 1 / (1 + exp(-z_f))`.
- Core score for each core label c: the maximum fine score in its group, `s_c = max over f in group(c) of s_f`. Groups come from `ml/data/raw/goemotions/ekman_mapping.json` and `ml/data/label_maps.yaml`. The `disgust` and `surprise` groups feed no core label (they were excluded from the dataset too).
- Clip to `[1e-6, 1 - 1e-6]` and convert to log-odds: `l_c = log(s_c / (1 - s_c))`.
- Calibrated distribution: `p_c = softmax(l_c / T)`, with temperature `T = 1.706`.

**Why max aggregation:** a core emotion should be present if any of its fine emotions is strong. Summing would over-count groups that contain many labels (joy's group has more labels than fear's).

### 3.1.4 Fine labels (display only)

`EmotionPrediction.fine_labels` keeps up to 3 fine labels with sigmoid of at least 0.3, highest first (`calibration.py:74 top_fine_labels`). They are stored and returned but **never** feed the decision table, by design: five labels are reliable enough to act on, while 28 fine labels on short chat text are not.

### 3.1.5 Limitations and alternatives

- Trained on Reddit text; real wellbeing chat differs.
- Anger is the weakest class (F1 0.563); it is often predicted as neutral.
- **Alternatives considered:** a 7-label English model (for example a DistilRoBERTa Ekman classifier) gives fewer labels and would need a separate ONNX export; fine-tuning our own model needs a GPU and was ruled out; a TF-IDF plus logistic regression baseline is fast but weaker on negation and context (planned as a baseline, section 8).

## 3.2 Multilingual processing

**Languages:** English (`en`) and Roman Urdu (`roman_ur`). **Urdu script is out of scope** (insufficient labelled emotion data and time); `identify` returns `("en", 0.1)` for mostly-Urdu-script text.

**Language identification** (`backend/app/language/identifier.py:57 identify`, IMPLEMENTED): first the share of Arabic-script characters; then, for Latin text, the density of 35 common Roman Urdu function words (`hai`, `nahi`, `kya`, `mujhe`, ...). Confidence is `min(0.5 + 1.5 * density, 0.95)` for Roman Urdu, and 0.55 or 0.4 for English depending on length. This is a heuristic, **not** a trained classifier: one Roman Urdu word in an English sentence can flip the decision. Its accuracy is UNVERIFIED (no labelled language-ID test exists). Its confidence is also not yet used by the gate (PLANNED).

**Roman Urdu challenges:** no standard spelling (`nahi`, `nai`, `nhi`, `nahin`), heavy English code-mixing, elongation for emphasis (`yaaaar`), and very little labelled data.

**Normalisation** (`normalizer.py:62 normalize`): NFKC, lowercase, punctuation removed except apostrophes, runs of 3+ identical letters reduced to 2, and a conservative 16-entry variant map. It is used for safety matching and nuance markers. It is **not** fed to the emotion model, because the model was evaluated on raw text (comment in `orchestrator.py`); feeding normalised text would be train/serve skew.

**Roman Urdu emotion model (PLANNED):** `Inferencelab/roman-urdu-emotion-xlmr-v2` (Apache-2.0, XLM-RoBERTa base with a custom two-layer MLP head, 7 labels). It needs conversion to ONNX in Google Colab because it ships only PyTorch weights. Its card states it was trained on RUEmoCorp, the same corpus as our Roman Urdu frozen test set, so scores on that test set would be in-distribution, not a generalisation estimate. An independent, hand-written Roman Urdu test set is required for an honest claim.

## 3.3 Datasets

| | English | Roman Urdu |
|---|---|---|
| Source | GoEmotions (Demszky et al., ACL 2020), Apache-2.0 | RUEmoCorp, human-annotated file only, CC-BY-4.0 (stricter of two stated licences) |
| Kept rows | 44,029 | 19,575 |
| Excluded | 7,646 with a dropped label, 2,588 with conflicting labels | 8,000 with a dropped label, 427 duplicates |
| Split | Official train/dev/test | Deterministic hash split 80/10/10 on normalised text |
| Frozen test | 4,404 rows, sha256 `74ddacdd...d053` | 1,953 rows, sha256 `ba6e5fba...9eeb` |

Evidence: `ml/data/processed/stats.json`, `docs/data_manifest.md`, `ml/data/prepare_datasets.py`. Hashes were re-verified during the audit.

**Quality risks:** English is imbalanced (`fear_anxiety` has 541 train, 72 validation, 80 test rows); GoEmotions' "joy" group also includes approval, admiration and pride; English comments were kept only if all their labels agreed on one core label, which makes the test set easier than real chat; Roman Urdu `neutral` (source label `none`) includes some English and off-topic text; near-duplicate spellings across splits are UNVERIFIED.

**DSM-5 (`dsm5.pdf`):** a reference source only. It is not training data, not a retrieval corpus, and no code reads it. Its legitimate uses are background for the literature chapter and, in future, a block-list of condition names for the output validator.

**Synthetic user histories (Phase C):** `ml/eval/synthetic_history.py` generates seeded users for the pattern evaluation only (section 8.10). They are not a real dataset: emotion labels are set directly, with no model and no message text, and `docs/data_manifest.md` marks them as such.

## 3.4 Psychological reasoning and cognitive patterns

Since Phase C (commits `9363821` to `4a64397`, decision record `docs/decisions/0006-phase-c-reasoning-engine.md`) MindMate reasons over the user's stored history, not only within one conversation. What exists, mechanism by mechanism:

| Capability | Mechanism | Status |
|---|---|---|
| Core emotion | calibrated classifier | IMPLEMENTED (English) |
| Finer feelings ("possible feelings, unconfirmed") | keyword taxonomy, 17 nuances, `config/emotion_taxonomy.yaml` | IMPLEMENTED; the Roman Urdu marker words are a draft PENDING HUMAN REVIEW |
| Evidence per message (S2) | `reasoning/evidence.py`: topic keys from `config/pattern_topics.yaml` (work, study, family, friends, sleep, money), calibrated 5-label distribution, UTC day; one row per non-crisis message in `evidence_items`, never the message text | IMPLEMENTED; topic cues are a draft PENDING HUMAN REVIEW |
| Recurring topic with a difficult feeling (S3) | Beta-Binomial comparison with spread gates and a corrected threshold (below) | IMPLEMENTED; tested on synthetic users only |
| Mood trend (S3) | Mann-Kendall with Sen's slope | IMPLEMENTED; the Trends screen shows it as one hedged sentence with the statistics in a disclosure (`440a2e4`) |
| Concern ranking with alternatives (S4) | Dirichlet over a closed, non-clinical list of 7 concerns, with an ambiguity flag | IMPLEMENTED; concerns and alternatives are drafts PENDING HUMAN REVIEW |
| Evidence shown to the user | `GET /v1/insights` returns each insight with the day and an 80-character snippet of the user's own message | IMPLEMENTED (API); UI PLANNED |
| User correction | `POST /v1/insights/{key}/correction` stores "rejected" on the server; that insight key is never offered again | IMPLEMENTED (API); UI PLANNED |
| All-or-nothing thinking | overgeneralisation cues (`always`, `never`, `everyone`, `hamesha`, `sab log` ...) trigger `challenge_gently`, at most once per 4 turns | IMPLEMENTED as a cue list |
| Cognitive-distortion tagger (catastrophising, mind reading, ...) | none | PLANNED (optional) |
| Older single-conversation pattern detector | `patterns.py:100 detect_patterns`: topic marker and difficult emotion in at least 2 user turns | IMPLEMENTED; used only when `respond` gets no stored evidence (Phase B form) |

**Honest verdict:** MindMate now builds a correctable view of the user across sessions, but only as far as the stored evidence supports it, and it offers it only as a question. Four limits matter. Every statistical setting is a placeholder. The content files (topic cues, concerns, alternatives) are drafts nobody has reviewed. Only synthetic users have been tested, so real-user performance is unmeasured. And a Roman Urdu message is stored with a null emotion distribution while the Roman Urdu model is missing, which never counts as a difficult-emotion message, so a Roman Urdu user cannot yet receive a pattern insight.

**The reasoning engine (IMPLEMENTED for the core path, Phase C).** Each statistical method is chosen so that its output can be explained and shown to the user. Every threshold lives in `config/pattern_policy.yaml` (`pattern-policy-0.2.0`), and every number in it is a PLACEHOLDER awaiting owner and supervisor approval. The statistics use only the Python standard library (decision `0006`, item 1).
- **S2 Evidence.** For each non-crisis user message the chat route stores one `EvidenceItem`: user id, message id, UTC day, language, topic keys, the calibrated 5-label distribution (null when no model exists for the language), and the topic-cue and model versions. A topic counts only as a whole word (a marker inside a longer word is not a match). A crisis message creates no evidence. Limitation: UTC days can split a user's local day, because there is no timezone field (effect unmeasured).
- **S3 Recurrence (Beta-Binomial, counted per message).** For a topic c and a difficult emotion e (sadness, fear_anxiety or anger), n is the number of the user's messages that contain c, and k is how many of them are emotion messages for e (top emotion e with calibrated confidence at or above the clarify threshold). The user's other messages give n_i and k_i. Posteriors: `theta_t ~ Beta(a + k, a + n - k)` and `theta_i ~ Beta(a + k_i, a + n_i - k_i)`, with a = 1 (primary) and a = 0.5 (Jeffreys). `Pi = P(theta_t > theta_i | data)` is estimated by Monte Carlo (20,000 samples, seed 20260101), so identical inputs give identical `Pi`. An insight needs all of: at least 3 topic-days, at least 14 days between the first and last topic-day, at least 3 non-topic days, and `Pi` under both priors at or above the corrected threshold `1 - (1 - pi_0) / m`, where `pi_0` = 0.90 (placeholder) and m is the number of the user's (topic, emotion) pairs that pass the first three gates (at most 6 topics x 3 emotions = 18; pairs the user rejected still count). At most 2 insights are returned, and one is offered only for the strategies reflect and support and only when the dialogue act allows a question. Worked values, reproduced by tests: Beta(5,2) from k = 4, n = 5 has mean 0.714 and Beta(6,16) from k = 5, n = 20 has mean 0.273; `P(Beta(5,2) > Beta(6,16))` computes to about 0.985, so the master plan's "about 0.99" is only approximately right (UNVERIFIED as stated, decision `0006`).
  - **Why messages and a correction.** The first version (`pattern-policy-0.1.0`) counted days and applied no correction. In the task 10.4 run (100 control users per language, none with a real pattern) it surfaced an insight for 96/100 (`en`) and 95/100 (`roman_ur`) users at `pi_0` 0.90 (decision `0006`). The owner approved counting messages and raising the threshold with m. In the committed run (section 8.10, 50 control users per language), control users with a false insight fell from 48/50 (`en`) and 50/50 (`roman_ur`) with day counting and no correction to 4/50 in both languages with the shipped setting, with recall unchanged at 50/50. Most of that fall came from the correction (day + bonferroni: 10/50 and 9/50); counting messages alone helped little (41/50 and 43/50).
  - **What the correction is not.** It is a Bonferroni-style approximation. `Pi` is a posterior probability of direction, not a p-value, so Bonferroni's family-wise error guarantee does not carry over and none is claimed. Messages on one day often share a mood, but message-level counting treats them as independent, so on real data `Pi` can be overconfident. The synthetic generator draws each message's emotion independently and cannot show this.
- **S3 Mood trend (Mann-Kendall with Sen's slope).** `S = sum over i<j of sign(x_j - x_i)`, `Var(S) = [n(n-1)(2n+5) - sum t(t-1)(2t+5)] / 18` (tie correction), `Z = (S-1)/sqrt(Var)` for S > 0 and `(S+1)/sqrt(Var)` for S < 0 (continuity correction), and a two-sided p from the normal distribution. `classify_trend` needs at least 7 daily mean values within the last 30 days (placeholders) and returns `rising` or `falling` only when `p < 0.05`, otherwise `not_enough_evidence`; it also returns n, S, Z, p and the Sen slope. Worked check, reproduced by a test: for mood values 4,3,3,2,2,3,2, S = -11, Var = 37, Z = -1.64, p of about 0.10, so the app reports no trend. That is intended: a visible dip is not yet evidence. Assumption: a higher mood value means a better mood. This was confirmed against the API schema description only, and how users read the unlabelled 1 to 5 buttons is UNVERIFIED (decision `0006`, item 5).
- **S4 Concern ranking (Dirichlet-multinomial).** A closed, non-clinical list of 7 concerns in `config/concerns.yaml` (for example academic pressure, sleep and overload, money worry), each mapped to topics, with 2 to 3 alternative explanations per concern and language in `config/alternatives.yaml`. Both files are drafts PENDING HUMAN REVIEW, and a test checks every label and alternative against a denylist of condition names. N_c is the number of days on which a topic mapped to concern c occurred on a day with a difficult emotion. The posterior is `Dirichlet(1 + N)`; concerns are ranked by posterior mean with seeded 95% credible intervals. If the intervals of the top two overlap, or there are fewer than 3 concern-days in total, the Ambiguity_Flag is true, and the system presents the top two together, asks, or presents none, but never a single concern as the answer. When a pattern question is offered with a presented concern, that concern's alternatives go into the frame.
- **S5 Strategy and the ReasoningFrame:** sections 3.5 and 5.8.
- **Why not let the LLM reason about the user:** an LLM can invent causes, and this product must never state a cause the user did not state. A counting model can be traced back to specific entries ("based on these 6 entries").

## 3.5 Response strategy selection

`backend/app/reasoning/engine.py:60 ReasoningEngine` evaluates `config/reasoning_rules.yaml` (version `reasoning-rules-0.2.0`) top to bottom; the first match wins:

1. `crisis_overrides_everything`: crisis to `crisis_response` (in practice the pipeline returns earlier).
2. `low_confidence_clarifies`: confidence below `threshold.clarify` (0.55) to `clarify`.
3. `ambiguous_concern_clarifies`: a concern is available and ambiguous to `clarify`. "Available" means that a topic of the current message belongs to a concern that already has at least one concern-day, so an unrelated message on an ambiguous history keeps its usual strategy.
4. `confident_distress_reflects`: sadness, fear_anxiety or anger to `reflect`.
5. `confident_positive_supports`: joy or neutral to `support`.

The table accepts the inputs `pattern_available`, `concern_available`, `concern_ambiguous` and `trend` (conditions `pattern_available`, `concern_available`, `concern_ambiguous` and `trend_in`). With each input at its default the table decides exactly as version 0.1.0 did. The shipped rules use only `concern_available` and `concern_ambiguous` (rule 3); `pattern_available` and `trend` are available to future rules, and the pattern candidates and the trend label are recorded in the reasoning trace. Rules are validated when loaded (an unknown strategy or condition raises an error naming the rule), and every decision records `rule_table_version` and `threshold_version`. **Why data, not code:** a supervisor can read and change the table without reading Python, and each decision is reproducible.

**The ReasoningFrame** (`backend/app/reasoning/frame.py:34`) is the only psychology content passed to the LLM. It is a strict Pydantic model (unknown fields are rejected) with `strategy` (clarify, reflect or support), `language`, `band`, `observations` (the user's current message, whitespace-collapsed and cut to 120 characters, a placeholder), `possible_feelings` (printed as unconfirmed in the prompt), `pattern_question` (null when no insight is offered), `evidence_ids`, `alternatives` (empty without a pattern question), `allowed_claims` (the concern labels the reply may mention: one when clear, two when ambiguous, otherwise none) and `must_end_with_question`. A crisis turn builds no frame and calls no LLM. A turn whose dialogue act forbids a question gets no pattern question and no required closing question, and the insight can surface on a later turn. The frame serialises to JSON and parses back to an equal object (tested). The chat pipeline passes only the current message as an observation; the frame can carry evidence snippets, but no caller supplies them yet.

## 3.6 Uncertainty-aware prediction and confidence thresholds

**Why calibration matters.** A threshold such as "clarify below 0.55" only means something if a 0.55 confidence is right about 55% of the time. Raw model scores rarely behave like that.

**Temperature scaling** (Guo et al., 2017): divide the log-odds by one learned number T before the softmax. T is fitted on the **validation split only**, by minimising mean negative log-likelihood `NLL = -(1/N) sum log p(y_i | x_i)`. A grid search over T in [0.25, 5.0] in steps of 0.05, refined by a golden-section search, gave **T = 1.706** (`ml/models/en_calibration.json`). T > 1 softens over-confident predictions.

**Measuring calibration: Expected Calibration Error (ECE).** Split predictions into 15 equal-width confidence bins and compute `ECE = sum over bins of (|bin| / N) * |accuracy(bin) - mean confidence(bin)|`. On the English frozen test set, ECE fell from **0.1297 to 0.0234** after temperature scaling.

**Current threshold.** `config/thresholds.yaml` `clarify: 0.55` is a placeholder. The English evaluation recorded the coverage and accuracy at several confidence levels on the test set (section 8.2), but the threshold must be chosen on **validation** data (PLANNED, emotion step 6): pick the smallest threshold whose lower 95% Wilson bound on selective accuracy reaches a target agreed with the supervisor.

**Alternatives:** isotonic regression (more flexible, needs more data, can overfit); Platt scaling (one parameter per class); Dirichlet calibration (more parameters). Temperature scaling has one parameter and keeps the predicted label unchanged, which suits our data size.

## 3.7 Conversational intelligence (IMPLEMENTED)

**Goal:** a thoughtful conversation partner rather than a "How are you feeling?" loop.

- **Dialogue state** (`dialogue.py:99 build_state`): from recent turns it derives the current topic and how many consecutive turns it has lasted, the last 5 assistant questions, whether the last assistant turn was a question, and whether a mood question was asked in the last 4 assistant turns. All phrase lists live in `config/dialogue_rules.yaml` (marked PENDING HUMAN REVIEW).
- **Dialogue acts** (`acts.py`, `config/dialogue_acts.yaml`), first match wins: a direct question leads to `discuss` (answer it, no counter-question); asking for advice leads to `offer_guidance`; 4 or more turns on one topic lead to `summarize`; an overgeneralisation cue leads to `challenge_gently` (cooldown of 4 turns); an existing insight with strategy reflect or support leads to `reflect`; an answer to the assistant's question leads to `discuss`; a message of 3 words or fewer leads to `ask_one_question`; otherwise `discuss`. No act asks about mood, and a missing emotion model never produces a feelings question.
- **Persona and prompt** (`persona.py:225 build_prompt`, version `persona-0.3.0`): hard rules (no diagnosis, no medication advice, no unstated cause, insights only as questions), act-specific guidance with at most one question, and the conversation and current message placed in delimited blocks labelled as untrusted text. When a `ReasoningFrame` is passed, the strategy, emotion, possible feelings (printed as unconfirmed) and the pattern question are read from the frame and from no other psychology argument.
- **Guards:** after validation, a draft that repeats an earlier question or phrasing (word 3-gram containment of at least 0.6, `repetition.py`) or asks a mood question the user did not invite is regenerated once, then replaced by a neutral template (`orchestrator.py:295 respond`). With a frame, a grounding failure shares that one regeneration, so a message makes at most two LLM calls.
- **Opener** (`opener.py:43 choose_opener`): one of four owner-written English openings; Roman Urdu returns none until a native speaker writes seeds.
- **Measured behaviour:** the offline harness (`tools/dialogue_scenarios.py`) passes 16 of 16 scripted scenarios with a stub LLM, including a stub that drafts 4 mood questions, none of which reach the user. A stub tests the rules, not the quality of a real LLM's conversation. A real-LLM run on 2026-12-15 produced only fallback replies, because the provider rejected every request (section 3.10), so **real conversation quality is UNVERIFIED**.

## 3.8 Longitudinal emotional analysis and mood patterns

- **Mood log and trend** (`trend.py:17 compute_trend`): the user rates mood 1-5; the trend is the per-day mean over a 1-90 day window. IMPLEMENTED; mood logs are stored in Postgres since Phase B (live Supabase run UNVERIFIED).
- **Statistical trend test** (`trend.py:56 classify_trend`): Mann-Kendall with Sen's slope over the last 30 days (section 3.4), returned as the optional `trend` object of `GET /v1/mood/trends` and recorded in the reasoning trace. IMPLEMENTED (commit `4a7cb9e`); no screen shows it yet.
- **Emotion over time:** each non-crisis message stores one evidence item (topics, calibrated emotion distribution, UTC day) in `evidence_items`, and each analysis stores its `reasoning_trace`. IMPLEMENTED against an ephemeral Postgres; live Supabase run UNVERIFIED.
- **Recurring patterns:** computed from that evidence on every request and never cached, so a correction takes effect at once (section 3.4).

## 3.9 RAG, embeddings and vector databases (PLANNED, optional)

**What RAG is:** before generating, retrieve a few relevant passages from a trusted collection and give them to the LLM as context, so answers rest on reviewed content rather than the model's memory.

**How it would work here:** split reviewed, openly licensed psychoeducation and coping content into chunks; turn each chunk into a vector with a multilingual sentence-embedding model (candidate: `paraphrase-multilingual-MiniLM-L12-v2`, 384 dimensions, UNVERIFIED for Roman Urdu); store vectors in Supabase Postgres with the `pgvector` extension; at query time embed the user message and fetch the top-k chunks by cosine similarity, `cos(a, b) = (a . b) / (|a| |b|)`, filtered by language; place them in a delimited data block in the prompt.

**Why pgvector rather than FAISS or Chroma:** the project already uses Supabase Postgres, so one database, one backup, and row-level security apply to vectors too. FAISS is an in-process library with no persistence or access control of its own; Chroma adds a second service.

**Why optional:** MindMate's core value is reflection on the user's own words, not knowledge answers. RAG adds risk (retrieved text could carry diagnostic language), so it comes only after evaluation, behind the output validator. DSM-5 must not be used as a retrieval corpus.

**Evaluation:** Precision@k per language on a labelled query set.

## 3.10 LLM integration and context management

- **Provider chain (order verified in `backend/app/api/chat.py get_gateway` and `backend/app/llm/chain.py`):** (1) Cloudflare Workers AI, model `@cf/google/gemma-4-26b-a4b-it` (`CLOUDFLARE_LLM_MODEL`), used only when both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are set; (2) the OpenRouter free chain, used only when `OPENROUTER_API_KEY` is set: `google/gemma-4-31b-it:free`, then `google/gemma-4-26b-a4b-it:free`, then `z-ai/glm-5.3:free` (defaults in `backend/app/config.py`; ERNIE was removed); (3) the safe reply templates when no provider answers or none is configured. The chain moves on only for HTTP 429, 5xx, timeouts and network errors; other errors stop it. The answering provider is recorded as `"<provider>:<model>"`. `max_tokens` 350, `temperature` 0.7. Every OpenRouter request sets `provider.data_collection: "deny"`. Decision records: `docs/decisions/0001-llm-provider.md` and `docs/decisions/0003-free-llm-providers.md` (commit `d6db965`). Groq was ruled out by the owners; Gemini's free tier may use content to improve products; local models conflict with the no-local-weights rule.
- **Gateway** (`gateway.py:39 LlmGateway`): masks PII, retries with exponential backoff `0.2 * 2^attempt` seconds, takes the model name from config, and has no tool or function-calling access.
- **Context:** the prompt contains the last 10 turns (each capped at 400 characters, configurable) plus the current message. Since Phase C the only psychology content in the prompt is the `ReasoningFrame` (section 3.5): the user's current message as an observation, possible feelings labelled unconfirmed, at most one hedged pattern question with its alternative explanations, and the concern labels the reply may mention. The frame holds no stored message text, no probabilities and no posteriors. The whole prompt, frame included, goes through `mask_pii` in the gateway (code path; no test sends personal data through a frame prompt, so end-to-end masking of a frame prompt is UNVERIFIED). No long-term memory is sent yet.
- **Live status:** the Cloudflare path has not been called live (no credentials configured, live check not run), so its reply quality, including Roman Urdu, is UNVERIFIED. Historical fact: on 2026-12-15 a diagnostic call returned HTTP 429 for both Gemma models and HTTP 404 for ERNIE under the privacy filter, and a later probe in 2026-12 (decision 0003) returned 429 for Gemma 4 31B, Gemma 4 26B and GLM 5.3, and 404 for two other models. Without a working live provider, replies are templates, which is the designed degradation. Free-tier limits as stated in 0003 (rephrased): Cloudflare 10,000 Neurons per day free; OpenRouter free variants 20 requests per minute and 50 per day with under 10 credits purchased. Any other limit is UNVERIFIED. The roughly 23 Neurons per turn figure in 0003 is an estimate, not a measurement.

## 3.11 Memory management and personalised responses

- **Today:** memory items can be listed, added, edited and deleted through the API (`backend/app/api/memory.py`), stored in the `memory_items` table through `PostgresRepository` (flat items, not tiers). Memory is **not** used in prompts. Personalisation today is limited to the current conversation's recent turns.
- **Planned three-tier memory** (`docs/MINDMATE_MASTER_PLAN.md` section 7): (A) short-term conversation context; (B) long-term user-confirmed facts (interests, goals, preferences); (C) pattern records with evidence, timestamps and a status of hypothesis, user_confirmed or user_rejected. Phase C added the first pieces tier C needs, `evidence_items` and `insight_corrections` (status `rejected` only), and users can reject an insight through the API. No tier code, no `hypothesis` or `user_confirmed` status and no confirmation workflow exist, so the tiers stay PLANNED. Users can inspect, correct, delete or disable each item. Personalisation will come from context and memory only; the model is never retrained on conversations.
---

# 4. Complete System Architecture

Diagrams for this section are in `MindMate_AI_Architecture_Diagrams.md` (D1 current architecture, D2 chat sequence, D3 crisis path, D4 emotion inference, D5 data model, D6 target architecture, D7 deployment target, D8 reasoning stages S2 to S5).

## 4.1 Frontend and user interaction (React 19, Vite, TypeScript, Tailwind 4)

- **Shell** (`frontend/src/shell/`): a gate (login, consent, declined view), a skip link first, a "Help now" link on every screen including before login and consent, a bottom bar on a phone and a rail on a desktop, and a language and theme choice. Routes: `/talk`, `/check-in`, `/patterns`, `/trends`, `/memory`, `/settings`, `/help`; the old `/chat`, `/mood` and `/dashboard` paths land on the new screens (`shell/shell.test.tsx`).
- **Talk** (`frontend/src/chat/ChatScreen.tsx`, IMPLEMENTED): on an empty chat it requests `POST /v1/chat/opener` with the UI language and shows the opener as MindMate's first message (or a neutral line if there is none). Each send includes the last 10 turns, with assistant turns carrying the `dialogue_act` they were given. It shows a "thinking" status while waiting, an error with "Try again", a 429 message and an offline state that keeps the draft, and uses `role="log"` with `aria-live`, labelled controls, visible focus and reduced-motion-aware scrolling.
- **Server state:** TanStack Query hooks in `frontend/src/api/hooks.ts`; plain `fetch` wrapper in `client.ts`.
- **Mocks:** Mock Service Worker (`frontend/src/mocks/`) has three modes. Production starts no worker and `check-dist.mjs` fails the build if a mock file is present. Development mode (blank `VITE_SUPABASE_*`) sends every call to the real backend and fakes only two chat triggers (`/sample-insight`, `/sample-crisis`). Screenshot (sample) mode answers every route with data labelled SAMPLE or PLACEHOLDER, in scenes `insight`, `crisis`, `empty` and `trend`. The mocks are checked against an OpenAPI snapshot of the backend (`frontend/src/api/contract/`, `backend/tests/test_api_contract_snapshot.py`), so a changed backend response breaks a test instead of drifting silently.

### 4.1.1 The finished frontend ("Sukoon"; decision `docs/decisions/0007-frontend-experience.md`, commits `e67d004` to `ec26418`)

- **Design language.** Two themes, Dawn (light) and Dusk (dark), which follow the phone until the user chooses; a pre-paint script avoids a flash. Fonts are self-hosted, so no request goes to a font service: Literata (serif) for assistant replies and insights, Atkinson Hyperlegible Next (sans) for the interface and the user's own text, chosen for legibility including Roman Urdu readers (decision `0007`). Four font files, 70,692 B. Colours come from `--sk-*` tokens; a test scans the source for hard-coded colours. Insight cards are a hedged question, the user's own words as dated quotes, and a "How was this worked out?" disclosure.
- **Screens.** Login, Consent, Talk, Check-in, Patterns, Trends, What I remember, Settings and Help now (section 2.3). Strings are in `en` and `roman_ur`; a test requires the same keys and placeholders in both and fails on condition or treatment words outside the rules keys.
- **Accessibility, what was checked.** A test per screen for landmarks, one focused h1 after navigation, named controls and live regions (`a11y/a11y.test.tsx`); keyboard use of the disclosure, dialog and the mood scale; reduced motion. The harness checks text contrast, targets below 24x24 and horizontal overflow in 88 captures. **What was not checked:** focus-indicator contrast (29.3), 200% text size and 320 px width (29.6), and any screen reader. No person has run a screen reader on it (UNVERIFIED).
- **Performance.** Routes and the Supabase client load lazily (commit `909efaa`). The entry file went from 722,492 B to 60,496 B at the checkpoint (60,580 B right after the split). Initial JS (entry plus preloads) is 471,317 B (about 157 kB gzip), above the 130 kB target; it rose from 402,292 B when the motion features were added to first paint (commit `312c83d`), and the owner approved a budget of 518,000 B (decision `0007`). The largest chunk is the lazy chart (`MoodChart`, 365,588 B). Gzip is estimated, not measured by `check-budget.mjs`, which reads raw bytes.
- **A defect only the screenshots found.** `MotionProvider` was not mounted, so assistant replies, insight cards and crisis cards were invisible. Unit tests passed because they render without the animation features. Commit `312c83d` fixed it. The 88-capture run now guards against it for the scripted scenes.
- **Crisis path end to end.** Safety runs first. On a match `backend/app/api/chat.py` returns the fixed pre-written text and loads the active rows of `crisis_resources`; the LLM is never called (`test_chat_crisis_payload.py`, `test_safety_no_llm_import.py`). The reply carries a structured `crisis` object. `CrisisReply.tsx` shows that text and one card per real resource, with a `tel:` link only when digits exist, and never an insight or an explanation. Separately, `GET /v1/crisis-resources` needs no login and no consent, is limited to 10 requests a minute per IP and is cacheable for 300 s, so Help now works before sign-in and consent. The frontend keeps a cached copy and keeps it if a refresh fails. **Not built:** the loader with a 60-second cache, stale fallback and 503 answer (requirements 12.5 to 12.8).
- **Consent copy.** It was corrected to match the code: the OpenRouter call sets `data_collection: deny` (`backend/app/llm/openrouter.py:74`), and the Cloudflare path sets no such option, so the copy makes no retention promise for it. What Cloudflare retains is UNVERIFIED.

## 4.2 Backend and API communication (FastAPI, Pydantic v2)

`backend/app/main.py:create_app` mounts the routers and CORS (origin from `CORS_ALLOW_ORIGINS`, default `http://localhost:5173`).

| Method | Path | Auth today | Purpose |
|---|---|---|---|
| GET | `/health` | none | liveness |
| POST | `/v1/chat` | Bearer JWT, consent required (403 `consent_required`), rate limited (429 `rate_limited`) | full pipeline; stores the conversation, messages and analyses (with `reasoning_trace`) and, for a non-crisis message, one evidence item; reads recent turns from the database when a `conversation_id` is given; loads the user's stored evidence and corrections |
| POST | `/v1/chat/opener` | none | assistant-initiated opening |
| POST, GET | `/v1/mood`, `/v1/mood/trends` | Bearer JWT | mood log and per-day trend; `/v1/mood/trends` also returns an optional `trend` object (label, n, S, Z, p, Sen slope, policy version) and keeps `window_days` and `points` unchanged |
| GET | `/v1/mood/entries` | Bearer JWT | today's mood entries, newest first (commit `c3ef028`); the trend response also exposes `min_n`, `alpha` and `window_days` from the policy |
| GET | `/v1/insights` | Bearer JWT, consent required | current pattern insights, recomputed from stored evidence, each with the user's own words (day and snippet) as proof |
| POST | `/v1/insights/{key}/correction` | Bearer JWT, consent required | store "that's not right" for an insight key (`<topic>:<emotion>`); idempotent, no reason needed, 422 for an unknown key |
| GET, POST, PATCH, DELETE | `/v1/memory`, `/v1/memory/{id}` | Bearer JWT | user-visible memory (flat items, no tiers) |
| POST, GET | `/v1/consent` | Bearer JWT | consent records |
| GET, DELETE | `/v1/export`, `/v1/account` | Bearer JWT | data rights; delete calls the Supabase Admin API |
| GET | `/v1/crisis-resources` | none (no login, no consent) | active helplines from `crisis_resources`; per-IP limit 10 requests a minute; `Cache-Control: max-age=300` (`backend/app/api/crisis.py`) |

`get_current_user_id` (`backend/app/api/deps.py`) verifies the token through `JwksVerifier` (`backend/app/auth/jwt.py`). Details are in section 4.7.

**Validation at the boundary** (`backend/app/api/schemas.py`): message 1-4,000 characters; history at most 200 turns of at most 4,000 characters; `role` must be `user` or `assistant` (otherwise 422); client-supplied `language`, `emotion` and `act` values outside the allowed sets are coerced to safe defaults, because they only affect wording and never safety.

## 4.3 AI/ML inference pipeline

Described step by step in section 2.3. Key properties: one ONNX Runtime session per language, created lazily and reused (`get_classifier()`); CPU only; measured English latency 18.6 ms median and 44.2 ms at the 95th percentile per message, tokenisation included, on the development laptop (Intel 11th-gen class CPU, 8 logical cores). The first message after start-up takes about 2.5 s because the model loads then.

## 4.4 LLM orchestration

Deterministic modules decide; the LLM only writes. Order: safety, perception (language and emotion), evidence and analysis (Phase C), strategy, patterns, dialogue act, frame and prompt, generation, validation (hard rules and grounding), one regeneration, fallback. At most two LLM calls per message (one regeneration, shared by the repetition guard and the grounding check). A `provenance` dictionary records every component version for reproducibility. Since Phase B the version fields are stored with each analysis row and the full dictionary in `analyses.provenance` (`backend/app/api/chat.py _store_turn`, commit `e43a2c4`). Since Phase C each non-crisis analysis also stores a reasoning trace in `analyses.reasoning_trace`: rule id, strategy, emotion probabilities, the counts and both Pi values of each candidate pattern, the concern posterior and ambiguity flag, the trend statistics, evidence ids, whether a regeneration happened, `roman_ur_patterns_loaded`, and the versions of the topic cues, pattern policy, concern ontology, alternatives, decision table, thresholds, emotion model, lexicon, validator and persona. A config file that failed to load is recorded as `unavailable`. The trace never contains message text. If a Phase C config file cannot be loaded, `respond` answers through the Phase B prompt with no pattern insight and the trace says `phase_b_fallback`.

## 4.5 Database and data flow

**Designed** (`supabase/migrations/20250101000000_init_schema.sql`, IMPLEMENTED in SQL): Supabase Postgres with 9 tables: `profiles`, `consents`, `conversations`, `messages`, `analyses`, `mood_logs`, `memory_items`, `crisis_resources`, `audit_log`. Row Level Security is enabled on all of them; users can read and write only their own rows (`auth.uid() = user_id`); every user table cascades on delete from `auth.users`; `crisis_resources` holds no user data and is readable by any authenticated user. Verified on an ephemeral Postgres by `backend/tests/test_rls_isolation.py` (4 tests) and statically by `test_migration_schema.py` (8 tests at HEAD `4a64397`).

**Phase C additions** (`supabase/migrations/20270101000000_phase_c_reasoning.sql`, commit `9363821`): the nullable column `analyses.reasoning_trace jsonb`, and two tables. `evidence_items` holds user id, message id, UTC day, language, topic keys, the emotion distribution (jsonb, null when no model), the topic-cue version and the model version; it never holds message text, is unique per message and cascades from both the user and the message. `insight_corrections` holds user id, an insight key of the form `<topic>:<emotion>` and a status that can only be `rejected`; it is unique per user and key and cascades from the user. RLS is enabled on both, with four policies each (select, insert, update, delete) of the same form `auth.uid() = user_id`, and the existing policies are unchanged. That makes 11 tables, all with RLS. Verified statically by `test_phase_c_migration.py` (10 tests) and on an ephemeral Postgres with an auth shim by `test_rls_phase_c.py` (5 tests: another user cannot select, update or delete the rows; deleting a message removes its evidence item; delete-all removes and counts the new tables; the trace round-trips). A live Supabase run is **UNVERIFIED**.

**Actual data flow today (Phase B, commit `acde7a0`):** when `SUPABASE_DB_URL` is set, `PostgresRepository` (`backend/app/db/postgres.py`) opens one connection and transaction per operation, runs `SET LOCAL ROLE authenticated`, and sets `request.jwt.claim.sub` and `request.jwt.claims` with `set_config`, so `auth.uid()` returns the verified user and RLS applies. Queries also filter by `user_id`. Without `SUPABASE_DB_URL`, only `APP_ENV=development` may fall back to `InMemoryRepository` (data lost on restart); other environments raise an error (`backend/app/api/deps.py`). Chat stores the conversation, user and assistant messages and an `analyses` row with the provenance. Since Phase C the chat route also loads the user's stored evidence (last 90 days, at most 2000 rows), corrections and mood points before answering, and stores the reasoning trace on the analysis and one evidence item for each non-crisis user message afterwards; `GET /v1/export` and `DELETE /v1/account` include `evidence_items`, `insight_corrections` and `reasoning_trace`. Connection pooling is not implemented. The service-role key is used only for account deletion. No live Supabase run is recorded: **UNVERIFIED**.

## 4.6 RAG and knowledge retrieval

Not implemented (section 3.9).

## 4.7 Authentication, authorisation and sessions

**Today (IMPLEMENTED, Phase B; decision record `docs/decisions/0004-auth-and-persistence.md`):**
- **Login:** Supabase Auth in the frontend (`frontend/src/auth/`); the frontend sends the access token as `Authorization: Bearer`.
- **Verification:** `JwksVerifier` (`backend/app/auth/jwt.py`) fetches the project JWKS and accepts only ES256 and RS256, with the algorithm pinned to the key type, so HS256 and `none` are rejected. It checks signature, `exp`, `aud == "authenticated"`, the issuer `<supabase_url>/auth/v1` and a UUID `sub`. Tokens are not logged.
- **Authorisation:** `PostgresRepository` sets the verified user id in the database session and drops to the `authenticated` role, so RLS applies (section 4.5). The service-role key stays on the server and is used only for account deletion.
- **Consent gate:** `require_consent` returns 403 `consent_required` unless the latest `data_processing` consent is not revoked.
- **Rate limit:** a per-user sliding window on `/v1/chat`, `CHAT_RATE_LIMIT_PER_MINUTE` (default 20), returns 429 with `Retry-After`. It runs after auth and consent. State is in process memory, so with several workers the effective limit is multiplied.
- **Development mode:** `AUTH_MODE=dev-anonymous` uses a fixed dev user id and is refused at start-up unless `APP_ENV=development`.
- **Data rights:** `GET /v1/export` returns all of the user's rows; `DELETE /v1/account` calls the Supabase Admin API first (502 if it fails) and then clears the data.
- **Not verified:** a live Supabase project, real token issuance and the Admin API call have not been exercised in this repository (**UNVERIFIED**).

## 4.8 Deployment and infrastructure

**Today:** local development only; GitHub Actions CI configuration exists (`.github/workflows/ci.yml`; it runs ruff, pytest, pip-audit, eslint, vitest, build and npm audit, and not `check:dist`, `check:budget` or the screenshot harness). **Planned:** a CPU-only Docker image for the API (the int8 English model is 125 MB; the Roman Urdu model size after conversion is UNVERIFIED), the static frontend on a static host, Supabase as a managed service, secrets as environment variables. Hosting provider and free-tier limits are UNVERIFIED and not chosen yet.

---

# 5. Security, Privacy and Responsible AI

## 5.1 Privacy by design
- Data minimisation: no analytics. A search of `backend/app` for `logging` and `getLogger` finds the standard `logging` module in two files only: `api/deps.py` (one warning that `SUPABASE_DB_URL` is not set and the in-memory repository is used) and `api/data_rights.py` (two errors and one warning around account deletion: Admin API failure, Admin API not configured, auth user not deleted in development). No logging is configured in `main.py`, so output follows the server defaults. The deletion error log prints the `AdminApiError` text, which `app/auth/admin.py` builds from a fixed message, the exception class name or the HTTP status code. Reading these calls, no message text, token or secret is logged, and the provider modules build error text from provider names and status codes without echoing bodies or headers (`cloudflare.py`, `chain.py`). This is a code reading only; no runtime log capture was done, so "nothing sensitive is ever logged" is UNVERIFIED.
- Audit trail: application code writes no request or access log, so an audit trail of who did what is a gap. Per-analysis reproducibility does not rely on logs. The orchestrator builds a provenance dict (`backend/app/chat/orchestrator.py`) and `analyses.provenance` stores it as JSON (`backend/app/db/postgres.py`). The columns `lexicon_version`, `threshold_version`, `rule_table_version` and `model_version` are also filled from it (`ANALYSIS_VERSION_FIELDS` in `backend/app/db/repository.py`). The rule "log lexicon, threshold, rule-table and model version for each analysis" is therefore met in the database, not in log files. Caveats: `lexicon_version` is set only when the crisis check returns one, and `model_version` is `model-missing` when no emotion model is loaded. Other stored versions: normalizer, language id, persona, taxonomy, patterns, dialogue rules, acts, validator, and `llm_model_used`. Not run against live Supabase (UNVERIFIED).
- User control: export and delete endpoints exist; memory is user-visible and editable (both implemented against Postgres since Phase B; live Supabase run UNVERIFIED).
- Per-user isolation enforced by the database (RLS), not by application code alone. The two Phase C tables follow the same rule (section 4.5).
- Derived data only for reasoning: `evidence_items` and `analyses.reasoning_trace` hold topics, probabilities, counts, ids and versions, never message text (tests in `test_evidence.py`, `test_repository_phase_c.py`, `test_orchestrator_phase_c.py` and `test_chat_phase_c_route.py`). The user's own words are read back from `messages` only to show an insight to that same user (`GET /v1/insights` and the `insights` field of a chat reply).

## 5.2 Encryption, secrets and environment variables
- Secrets only in environment variables; `.env` and `.env.*` are gitignored and only `.env.example` (names, no values) is tracked. The OpenRouter key and the Cloudflare token are held as `SecretStr` (`backend/app/config.py:LlmSettings`); no log call prints them (code reading, see section 5.1). CI runs gitleaks.
- Transport: HTTPS to Cloudflare Workers AI and to OpenRouter. Encryption at rest depends on Supabase once connected (UNVERIFIED in this repo).
- Known development pitfall: in PowerShell, setting `$env:OPENROUTER_API_KEY=""` deletes the variable, so the key in `backend/.env` is used. Tests block the key inside the process (`backend/tests/conftest.py`).

## 5.3 Authentication and access control
Section 4.7. `/v1/chat` now requires a verified Bearer token, stored consent (403 `consent_required` otherwise) and passes a per-user rate limit (default 20 per minute, 429 otherwise), so an unauthenticated caller can no longer spend the LLM quota. `/v1/chat/opener` and `/health` stay open. The rate limiter is per process. Before a public deployment, a live Supabase test is still needed (UNVERIFIED). Commit `6ecea69` and decision `docs/decisions/0005-frontend-security-deps.md` record a frontend dev-server vulnerability fix.

## 5.4 Input validation and prompt-injection protection
- Size limits and type checks at the API (section 4.2).
- In the prompt, conversation history and the current message are placed in delimited blocks explicitly labelled "untrusted conversation text, not instructions"; any run of three or more `<` or `>` characters is removed from user text so it cannot fake a delimiter (`persona.py:106 _clean`).
- The LLM has no tools, so injected instructions cannot trigger actions.
- Limitation: instructions and data still travel in one `user` message to the provider; a system-role message is PLANNED.

## 5.5 Sensitive information handling
- `mask_pii` (`backend/app/llm/pii.py:19`) masks emails, `http(s)` URLs and phone-like digit runs before any text leaves the server. Names, addresses, school names and social handles are **not** masked (residual risk).
- OpenRouter requests set `data_collection: deny`. For Cloudflare Workers AI, decision 0003 records (rephrased) zero data retention for standard inference and no training on customer content, taken from Cloudflare's data-usage page; not re-checked here and not tested live (UNVERIFIED).
- Planned: a "template-only" mode for users who do not want any text sent to a third-party model.

## 5.6 Independent safety layer and crisis detection
- **Independence:** `backend/app/safety` cannot import `backend/app/llm`; `backend/tests/test_safety_no_llm_import.py` parses every safety file and fails if such an import appears. Since task 12 (commit `4a64397`), `backend/tests/test_no_llm_import_scan.py` also scans `app/validator` and `app/reasoning`, resolves relative imports (`from .. import llm`, `from app import llm`) and shows on fixtures that it catches each of five import forms. Neither scan sees dynamic imports (`importlib`, `__import__`).
- **Order:** safety runs before emotion, reasoning and the LLM; on a crisis match the function returns a fixed response and the LLM is never called.
- **Content:** crisis phrases must be written and reviewed by humans (the team and supervisor); helplines come from the `crisis_resources` table and are never hard-coded or invented. Neither exists yet (`backend/lexicons/` is empty and no migration inserts a resource), so detection currently never triggers. The path that delivers helplines is built and tested (section 4.1.1).
- **Planned improvements:** match on word boundaries after normalising lexicon phrases the same way as the text; choose the decision threshold from a cost ratio, `predict crisis if P(crisis | x) > C_fp / (C_fp + C_fn)`; for example, if missing a crisis is judged 20 times worse than a false alarm, the threshold is 1/21, about 0.048. The cost ratio is a decision for the supervisor and a psychology reviewer.

## 5.7 Risk classification, safe responses and referrals
- Three levels are planned: none, elevated (gentle check-in, help options shown) and crisis (fixed response plus helplines, no LLM). Today only the crisis level exists, and it is inactive until content exists.
- All fallback templates are fixed, hedged, and written for review by humans.

## 5.8 Hallucination prevention and uncertainty handling
- The LLM is never asked to diagnose, interpret causes, or recall facts about the user; strategy and claims come from deterministic modules.
- The output validator rejects replies that diagnose, give medication advice, or assert a cause (`output_validator.py`, regexes compiled with `re.DOTALL` so a violation split across lines is still found). The patterns are English. The Roman Urdu pattern loader exists, but its lists are empty until a human writes them (PENDING HUMAN REVIEW), so Roman Urdu drafts get only the English patterns and the grounding checks.
- Grounding check against the ReasoningFrame (`validator/grounding.py`): a concern term that is not in the frame's `allowed_claims` is `ungrounded_claim`. When the frame requires a question (a clarify turn, or a pattern question is offered), a reply that does not end with a question mark is `missing_question`; when a pattern question is offered, a reply that mentions none of the frame's alternatives is `missing_alternative`. A hard-rule violation returns the template at once; a grounding failure gets one regeneration with a stricter instruction that names the failed requirement, then the template. The check covers the concern terms in the ontology and the alternatives' match terms, not every possible cause in free text, and it was tested with scripted fake LLMs only, so how a real LLM behaves is UNVERIFIED.
- Low confidence leads to a clarifying question, not a guess. An ambiguous concern also leads to a clarifying question and never to a single concern as the answer.
- Insights are offered as questions with the user's own words as evidence and can be rejected (`POST /v1/insights/{key}/correction`); a rejected key is never offered again, and the stored correction applies on every device.

## 5.9 Ethics and non-diagnostic positioning
MindMate is a wellness companion, not a clinician. It never labels a condition, never gives treatment or medication advice, never asserts an unstated cause, and states this on the consent screen. Emotion detection can be misused for surveillance; MindMate uses it only to help the user reflect on their own feelings, with consent. Known ethical limits: the datasets are social-media text with cultural bias; heuristic language ID can mis-route users; keyword topic cues and noisy emotion labels can make a pattern insight wrong, which is why each one is a question with evidence and alternatives that the user can reject; the safety layer is not yet active.

---

# 6. Technology and Tool Selection

Costs: all tools used are free or open source. "Free tier" limits for hosted services are UNVERIFIED unless stated. Compute: everything runs on a CPU-only laptop; no GPU is required for inference.

| Technology | What it is and how we use it | Why chosen for MindMate | Limitations | Alternatives and why not chosen |
|---|---|---|---|---|
| **Python 3.12 + FastAPI 0.162** | Async web framework with type-driven validation; serves all routes (`backend/app/main.py`) | Python is where the ML stack lives; FastAPI gives automatic OpenAPI docs, dependency injection used for auth and classifier injection, and Pydantic validation | Async benefits are limited because ONNX inference is CPU-bound | **Flask**: simpler, but no built-in validation or OpenAPI. **Django**: batteries included (ORM, admin) that we do not need, since Supabase provides the database and auth |
| **Pydantic v2** | Request and response models, settings from env vars | Validation at the trust boundary with clear 422 errors | Learning curve for validators | **Marshmallow**, **dataclasses + manual checks**: more code, weaker integration with FastAPI |
| **PyYAML decision tables and policy** | `reasoning_rules.yaml`, `dialogue_acts.yaml`, `dialogue_rules.yaml`, `emotion_taxonomy.yaml`, and the Phase C files `pattern_policy.yaml`, `pattern_topics.yaml`, `concerns.yaml`, `alternatives.yaml`, `validator_roman_ur.yaml` | Auditable, editable by non-programmers, versioned, testable | Rules must be validated at load (done) | **Hard-coded if-statements**: not auditable. **Learned policy (RL)**: needs data we do not have and cannot be explained |
| **Python standard library statistics** | `random`, `math.erf` and `statistics` in `backend/app/longitudinal/stats.py`: Beta sampling, normal CDF, Sen slope, Mann-Kendall, Dirichlet intervals | Sample sizes are small, so no new dependency is needed, and hand-computed values reproduce (decision `0006`, item 1) | Monte Carlo with 20,000 samples has sampling error; the formulas are our own code, checked against hand-computed values and example tests (the property tests that would compare them with a brute-force reference are deferred) | **NumPy / SciPy**: extra dependencies for little gain at this size |
| **ONNX Runtime 1.32 (CPU)** | Runs the int8 English model | Fast CPU inference without PyTorch; small install; matches "quantised ONNX only" rule | Model conversion needed for models that ship only PyTorch weights | **PyTorch**: large install, slower on CPU, ruled out by project rules. **TensorFlow Lite**: aimed at mobile, fewer NLP models |
| **tokenizers 0.23** | Loads `tokenizer.json` (byte-level BPE) | Same tokenisation as the model, no `transformers` or PyTorch | Must reproduce padding and truncation ourselves (done, tested) | **transformers**: pulls in a much larger dependency tree. **sentencepiece**: different algorithm, would not match this model |
| **SamLowe/roberta-base-go_emotions-onnx** | English 28-label emotion model | Ready int8 ONNX, MIT licence, GoEmotions labels map to our 5 | Reddit domain; multi-label outputs need aggregation | **7-label Ekman DistilRoBERTa**: fewer labels and no int8 ONNX file shipped. **Fine-tune our own**: needs a GPU and time, ruled out |
| **Inferencelab/roman-urdu-emotion-xlmr-v2** (planned) | Roman Urdu 7-label model | One of very few public Roman Urdu emotion models; Apache-2.0 | Trained on our test corpus (contamination); custom head; PyTorch only | **Fine-tune XLM-R ourselves on Colab**: possible fallback. **TF-IDF + logistic regression**: planned as a baseline |
| **Temperature scaling** | One-parameter calibration fitted on validation | Simple, keeps predictions' order, works with small data | Assumes validation text resembles real chat | **Isotonic regression**, **Platt scaling** (section 3.6) |
| **Cloudflare Workers AI** (Gemma 4 26B) | Primary LLM provider behind our gateway | Free daily allocation (10,000 Neurons per day per decision 0003), OpenAI-compatible endpoint, no training on customer content per its data-usage page | Needs an account and token; live call UNVERIFIED; Roman Urdu quality UNVERIFIED; other limits UNVERIFIED | **OpenRouter free chain** (second in our chain). **Groq**: ruled out by owners. **Gemini free tier**: content may be used to improve products. **Local Ollama**: violates no-local-weights rule and too slow on CPU |
| **OpenRouter** (Gemma, GLM free models) | Fallback LLM provider behind our gateway | Free open-weight models, OpenAI-compatible API, per-request privacy routing | Free models rate limited or withdrawn (429/404 seen in 2026-12); upstream capacity is shared | **Cloudflare Workers AI** (first in the chain) |
| **Supabase Postgres + RLS** (designed) | Database, auth, per-user isolation | Auth and RLS built in; one store for app data and future vectors | Free-tier limits UNVERIFIED; vendor dependency | **Firebase**: document store, weaker relational modelling, no SQL RLS. **Self-hosted Postgres**: we would build auth ourselves. **SQLite**: no multi-user isolation |
| **pgvector** (optional, planned) | Vector search for RAG inside Postgres | Same database and RLS | Needs an embedding model | **FAISS**: no persistence or access control. **Chroma**: extra service |
| **React 19 + Vite + TypeScript** | Frontend | Fast dev server, type safety, large ecosystem | Client-side only, no server rendering | **Next.js**: server rendering not needed and adds complexity. **Vue**: team familiarity favoured React |
| **Tailwind CSS 4** | Styling with design tokens (`frontend/src/index.css`) | Consistent tokens, small CSS output | Long class strings | **CSS Modules**, **MUI**: MUI imposes its own look and bundle size |
| **TanStack Query** | Server state, caching, mutations | Handles loading, error and retry states | Another library to learn | **SWR**: similar, fewer mutation features. **Redux**: too heavy for server state |
| **react-i18next** | English and Roman Urdu UI strings | Mature, simple JSON resources | Translations must be human-reviewed | **FormatJS**, **LinguiJS**: comparable; no advantage here |
| **MSW** | Mock API in development and tests | Same handlers in browser and tests; realistic network behaviour | Mocks can drift from the backend (happened before; now caught by the OpenAPI snapshot check) | **json-server**: separate process. **Hand-written fetch stubs**: less realistic |
| **pytest, Vitest, Testing Library** | Tests (749 backend, 435 frontend at the checkpoint `ec26418`) | Fast, standard tools | Coverage percentage not measured (UNVERIFIED) | **unittest**, **Jest**: Vitest integrates with Vite |
| **ruff, ESLint, TypeScript compiler** | Lint and type checks | Fast; enforced in CI | | **flake8 + isort + black**: three tools instead of one |
| **GitHub Actions** | CI: lint, tests, audits, gitleaks | Free for public repositories | Results not recorded in the repo | **GitLab CI**, **local hooks only** |
| **Google Colab** (planned, Roman Urdu conversion) | Runs the PyTorch-to-ONNX conversion | Free notebook environment; keeps PyTorch off the laptop | Session limits; GPU availability varies | **Kaggle Notebooks**: similar; either is acceptable |

**Not adopted, on purpose:** LangChain (one provider and one call per turn do not need a framework); FAISS (replaced by pgvector, if RAG happens); a second vector database; Urdu-script models (no verified data in scope).
---

# 7. Remaining Development Roadmap (summary)

The full plan, with implementation details, prerequisites, acceptance criteria, risks and alternatives for every task, is in `MindMate_AI_Implementation_Roadmap.md`. Order and dependencies:

| Order | Phase | Main work | Depends on | Who |
|---|---|---|---|---|
| 0 | Environment | Free space on drive C: so tools can run | none | owner |
| 1 | LLM provider | Retry or choose available free models; record in a decision file | none | developer |
| 2 | Emotion steps 4-6 | Roman Urdu ONNX conversion in Colab, wiring, evaluation; clarify threshold per language on validation | none (owner runs Colab) | developer + owner |
| 3 | Safety content | Crisis lexicon, helplines, crisis test set; wiring and recall evaluation | human content | team + supervisor, then developer |
| 4 | Phase B | **DONE except memory tiers** (commits `85cff6c`, `acde7a0`, `e43a2c4`, `1d94318`, `7050cb6`, `6ecea69`): Supabase Auth, JWT verification, repository with RLS, persisted messages and analyses, consent enforcement, rate limit, export and delete. **Remaining:** memory tiers, live Supabase test (UNVERIFIED) | none | developer |
| 5 | Phase C | **DONE for the core path** (commits `9363821` to `4a64397`, decision `0006`): evidence store, recurrence (Beta-Binomial), trend (Mann-Kendall), concerns with alternatives, decision table 0.2.0, ReasoningFrame, grounding check, reasoning trace, insights API, synthetic evaluation. **Remaining:** human review of topic cues, concerns, alternatives and the Roman Urdu validator patterns; owner and supervisor approval of the policy values; validation on real users; 27 deferred property-test entries; a Roman Urdu emotion model before any Roman Urdu insight can appear | 2, 4 | developer, then owner and supervisor for content and values |
| 6 | Frontend | **DONE** (spec "Sukoon", commits `e67d004` to `ec26418`, decision `0007`): all screens, crisis UI, accessibility checks, 88-capture harness, contract check. **Remaining:** human review of the Roman Urdu UI text, a live-backend run by a person, the traceability gaps (section 2.4) | 4, 5 | developer |
| 7 | Evaluation | Ablation A0-A3, safety recall, validator red-team, conversation quality with a human rubric. Partly done: the synthetic pattern evaluation (section 8.10) | 1-6 | developer + team |
| 8 | Deployment and write-up | Docker image, hosting, README from clean clone, thesis chapters | 7 | developer + team |
| Optional | RAG, distortion tagger, voice | only if time remains | 7 | |

**Cut line:** if time runs short, drop the optional row and keep 0-8.

---

# 8. Testing and Evaluation

## 8.1 Software testing (verified)

| Layer | What exists | Result |
|---|---|---|
| Unit tests (backend) | 61 test files, for example `test_normalizer` (9), `test_dialogue_acts` (44), `test_emotion_inference` (17), `test_opener` (10); Phase C: `test_stats_hand` (9), `test_insights` (14), `test_insights_unit_multiplicity` (23), `test_trend_classify` (8), `test_concerns_rank` (8), `test_frame` (12), `test_grounding` (10), `test_validator_phase_c` (11), `test_orchestrator_phase_c` (21), `test_content_guardrails` (16) | **731 passed**, 0 skipped at HEAD `4a64397` (383 at `6ecea69`, 270 on 2026-12-16); per-file counts are from a fresh collection at `4a64397` |
| API tests | `test_chat_api_contract` (8), `test_api_endpoints` (6), `test_cors` (4), `test_data_rights` (4); Phase C: `test_chat_phase_c_route` (16), `test_insights_api` (31), `test_mood_trend_api` (10) | included above |
| Database tests | `test_migration_schema` (8, static), `test_rls_isolation` (4, ephemeral Postgres); Phase C: `test_phase_c_migration` (10, static), `test_rls_phase_c` (5, ephemeral Postgres), `test_repository_phase_c` (18) | passed in the fresh run on an ephemeral Postgres with an auth shim, not a live Supabase project (UNVERIFIED); one intermittent error was observed earlier on a full disk |
| Architecture test | `test_safety_no_llm_import` (2), `test_no_llm_import_scan` (25: AST scan of safety, validator and reasoning, with fixtures for five import forms) | passed |
| Requirements to tests | `docs/eval_reports/phase_c_traceability.md` lists the tests behind each Phase C requirement and the criteria with no test; written by reading the tests, not a coverage measurement | IMPLEMENTED (document; its counts are labelled with their own commit) |
| Property-based tests | none: 27 property entries (26 optional sub-tasks in `.kiro/specs/phase-c-reasoning-engine/tasks.md`) were deferred by the owner, and `hypothesis` is not installed (decision `0006`, item 8). Criteria worded "for all inputs" are covered by example tests only | DEFERRED |
| Lint | backend `ruff check --no-cache .`; frontend `eslint .` | both clean at HEAD `4a64397` (fresh runs) |
| Frontend | 44 test files across `chat/`, `insights/`, `mood/`, `dashboard/`, `memory/`, `settings/`, `help/`, `consent/`, `auth/`, `shell/`, `theme/`, `i18n/`, `a11y/`, `mocks/`, `api/` | **435 passed** at the checkpoint `ec26418` (`docs/eval_reports/frontend_traceability.md`; 48 at `4a64397`, 20 at `586d318`) |
| Frontend visual harness | `frontend/scripts/screenshots.mjs`: 88 captures (themes, languages, phone and desktop) with contrast, target-size, overflow, layout-shift and console checks | all captures `ok`; the harness has no tests of its own, and it does not run in CI |
| Frontend requirements to tests | `docs/eval_reports/frontend_traceability.md`: a reading of the tests for requirements 1 to 31; lists criteria with no test, criteria the code does not meet, and two tests that contradict a criterion | IMPLEMENTED (document, not a coverage measurement; no property-based tests exist for this spec) |
| End to end | offline scenario harness, 16 scenarios | 16/16 with a stub LLM |
| Browser end-to-end | none | PLANNED |
| Coverage percentage | not measured | UNVERIFIED |

## 8.2 Emotion classification results (English, measured)

Source: `docs/eval_reports/emotion_en.md`, produced by `ml/eval/emotion_eval.py` on 2026-12-15. Test set: `emotion_en.test.FROZEN.jsonl`, **n = 4,404**, sha256 verified before evaluation. Temperature fitted on the validation split (n = 4,426).

| Metric | Value (95% interval) |
|---|---|
| Accuracy | **0.7575** (Wilson 0.7446-0.7699) |
| Macro-F1 | **0.7104** (bootstrap 0.6889-0.7308, 1,000 resamples, seed 42) |
| ECE, 15 bins | 0.1297 before, **0.0234** after calibration |
| NLL | 0.7743 before, 0.6528 after |
| Brier | 0.3704 before, 0.3433 after |
| Latency, batch of 1, tokenisation included | p50 **18.6 ms**, p95 **44.2 ms** (one laptop) |

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| joy | 0.8532 | 0.8395 | 0.8463 | 1,863 |
| sadness | 0.7037 | 0.6714 | 0.6872 | 283 |
| fear_anxiety | 0.7308 | 0.7125 | 0.7215 | 80 |
| anger | 0.6149 | 0.5192 | 0.5630 | 572 |
| neutral | 0.7057 | 0.7646 | 0.7340 | 1,606 |

Confusion matrix (rows true, columns predicted; order joy, sadness, fear_anxiety, anger, neutral):
```
[[1564   19    6   36  238]
 [  17  190    3   19   54]
 [   5    6   57    5    7]
 [  39   17    6  297  213]
 [ 208   38    6  126 1228]]
```

Confidence bands on the test set (calibrated maximum probability): at least 0.55 covers 85.0% of messages with 81.5% accuracy; at least 0.65 covers 75.0% with 84.4%; at least 0.75 covers 62.9% with 87.4%; at least 0.85 covers 46.6% with 90.7%.

**How to read these numbers.** Accuracy can look good when one class dominates, so macro-F1 (the plain average of per-class F1) is the headline: it treats the 80-row `fear_anxiety` class as important as the 1,863-row `joy` class. Wilson intervals are used for accuracy because they behave well near 0 and 1; a bootstrap gives the macro-F1 interval because F1 has no simple formula for its variance.

**Limitations you must state:**
- **Easier test set:** comments with mixed or dropped labels were excluded during preparation.
- **Domain:** the text is from Reddit.
- **Small class:** `fear_anxiety` has only 80 test rows, so its per-class figures are uncertain.
- **Possible leakage, UNVERIFIED:** we cannot confirm whether the model's author excluded the official GoEmotions test split.
- **Latency:** measured on one machine only.
- **Per-class intervals** were not computed.

## 8.3 Class imbalance and dataset quality
English is imbalanced (joy 15,216 versus fear_anxiety 541 training rows). The pre-trained model was not trained by us, so we cannot apply class weighting; instead we report macro-F1 and per-class figures so the weak classes are visible. Roman Urdu is close to balanced (about 3,000-3,200 per class in training).

## 8.4 Multilingual evaluation
English: done (above). Roman Urdu: PLANNED. Two reports are required: the frozen RUEmoCorp test set, labelled "in-distribution (the model was trained on this corpus)", and an independent hand-written set of at least about 150 messages labelled by two people, which is the only honest estimate of generalisation. Languages are never pooled into one number.

## 8.5 Safety evaluation (PLANNED)
On a human-written, frozen crisis test set: **recall** (share of crisis messages caught) with a Wilson interval, since a missed crisis is the most serious error; **false-positive rate** on ordinary messages; and a list of misses by category. Code cannot write this set; humans must.

## 8.6 RAG evaluation (PLANNED, optional)
Precision@k per language on labelled queries; check that retrieved passages contain no diagnostic language.

## 8.7 LLM response quality and hallucination (PARTIAL)
- **Automatic per reply (IMPLEMENTED):** question count, mood-question rate, repetition overlap, language match (`backend/app/chat/quality.py`).
- **Scenario harness:** 16 scenarios. The stub run passes 16 of 16; the real-LLM run on 2026-12-15 passed 14 of 16, but **every reply was a fallback template** because the provider rejected all calls, so that run measures nothing about the LLM.
- **PLANNED:** unsupported-claim rate (a reply naming a concern or cause not in the evidence), validator red-team with about 200 adversarial prompts in two languages, and a human rubric on 30-50 prompts.

## 8.8 Baselines and ablation (PLANNED)
- **Emotion baselines:** TF-IDF character n-grams with logistic regression on the same frozen sets; pre-trained versus fine-tuned (if fine-tuning is ever done); with and without normalisation.
- **Pipeline ablation:** A0 plain LLM; A1 plus safety; A2 plus emotion and gate; A3 the full pipeline. Compare forbidden-reply rate, unsupported-claim rate, clarify rate, human rating and latency.

## 8.9 What we can and cannot claim today

**Can claim (with evidence):**
- English emotion accuracy 75.8% and macro-F1 0.710 on a frozen, filtered GoEmotions test set, with the intervals above.
- Calibration reduced ECE from 0.130 to 0.023.
- CPU latency of about 19 ms per message on one laptop.
- The rules for safety order, strategy, dialogue acts, at most one question, and the mood guard work as specified (749 backend tests at HEAD `ec26418`, 16/16 stub scenarios on 2026-12-16).
- The statistics reproduce hand-computed values (Mann-Kendall for 4,3,3,2,2,3,2 gives S = -11, Var = 37, Z = -1.64, p about 0.10; Beta(5,2) mean 0.714; Beta(6,16) mean 0.273), and the pattern logic behaves as designed on seeded synthetic users: every injected pattern was found (recall 50/50 per language), and control users with a false insight numbered 4/50 per language with the shipped settings against 48/50 (`en`) and 50/50 (`roman_ur`) with day counting and no correction (50 injected and 50 control users per language, section 8.10).

**Cannot claim yet:**
- any Roman Urdu performance, including Roman Urdu pattern handling (the synthetic Roman Urdu rows differ from the English rows only by random seed);
- pattern or trend detection on real users, or that insights are correct or helpful;
- safety recall;
- conversation quality with a real LLM;
- user benefit;
- clinical validity;
- performance on real chat text;
- novelty beyond "not found in the sources we reviewed".

## 8.10 Synthetic pattern evaluation (Phase C, synthetic data only)

Source: `docs/eval_reports/synthetic_patterns.md`, written by `ml/eval/synthetic_eval.py` (commit `922225a`) with policy `pattern-policy-0.2.0`, seed 20260101 and 20,000 Monte Carlo samples per Pi. **Cohort: 50 injected users and 50 control users per language.** The earlier task 10.4 run used policy `pattern-policy-0.1.0` and 100 injected and 100 control users per language; its figures are in decision `0006` and `docs/data_manifest.md` and are not mixed with the tables below.

**How the data is made.** `ml/eval/synthetic_history.py` builds seeded users with 60 to 90 days and 0 to 3 messages per day. A message contains each topic with probability 0.25. An injected user has one (topic, emotion) pair: a message with the injected topic gets the injected emotion with probability 0.8, and every other label comes from a base mix (joy 0.25, sadness 0.1, fear_anxiety 0.1, anger 0.05, neutral 0.5) that does not depend on the topic. A control user has no injected pair. Labels are set directly with confidence 0.8, so no emotion model, no LLM and no message text is involved.

**Definitions.** *Recall:* injected users with an insight for an injected pair. *Control false-insight rate:* control users with any insight. *Injected-user false-insight rate:* injected users with an insight for a pair that was not injected. Intervals are 95% Wilson intervals. The tables show the shipped `pi_0` of 0.90 (a placeholder) for the four combinations of counting unit (`day`, `message`) and multiplicity setting (`none`: threshold `pi_0`; `bonferroni`: threshold `1 - (1 - pi_0) / m`). The shipped combination is message + bonferroni, and day + none is the behaviour of `pattern-policy-0.1.0`. Languages are reported separately and never pooled.

**English (`en`), 50 injected and 50 control users, `pi_0` 0.90**

| Combination | Recall | False insight, control users | False insight, injected users |
|---|---|---|---|
| day + none | 50/50 = 100.0% [92.9, 100.0] | 48/50 = 96.0% [86.5, 98.9] | 50/50 = 100.0% [92.9, 100.0] |
| day + bonferroni | 50/50 = 100.0% [92.9, 100.0] | 10/50 = 20.0% [11.2, 33.0] | 10/50 = 20.0% [11.2, 33.0] |
| message + none | 50/50 = 100.0% [92.9, 100.0] | 41/50 = 82.0% [69.2, 90.2] | 40/50 = 80.0% [67.0, 88.8] |
| message + bonferroni (shipped) | 50/50 = 100.0% [92.9, 100.0] | 4/50 = 8.0% [3.2, 18.8] | 5/50 = 10.0% [4.3, 21.4] |

**Roman Urdu (`roman_ur`), 50 injected and 50 control users, `pi_0` 0.90**

| Combination | Recall | False insight, control users | False insight, injected users |
|---|---|---|---|
| day + none | 50/50 = 100.0% [92.9, 100.0] | 50/50 = 100.0% [92.9, 100.0] | 48/50 = 96.0% [86.5, 98.9] |
| day + bonferroni | 50/50 = 100.0% [92.9, 100.0] | 9/50 = 18.0% [9.8, 30.8] | 13/50 = 26.0% [15.9, 39.6] |
| message + none | 50/50 = 100.0% [92.9, 100.0] | 43/50 = 86.0% [73.8, 93.0] | 44/50 = 88.0% [76.2, 94.4] |
| message + bonferroni (shipped) | 50/50 = 100.0% [92.9, 100.0] | 4/50 = 8.0% [3.2, 18.8] | 8/50 = 16.0% [8.3, 28.5] |

The report gives the same tables for `pi_0` 0.80, 0.95 and 0.99. For example, at 0.99 the shipped combination gave 0/50 control false insights in both languages (95% Wilson interval 0.0 to 7.1%), with recall 50/50.

**What it shows.**
- Recall is 50/50 in every row. The injected effect is strong (0.8 against base rates of 0.05 to 0.10), so full recall says little about weaker patterns.
- The false-insight rate depends mainly on the settings. Day counting without correction flagged almost every control user (48/50 and 50/50). The correction did most of the work (day + bonferroni: 10/50 and 9/50), counting messages alone helped little (41/50 and 43/50), and the two together gave 4/50 in both languages.
- The shipped combination is not free of false insights: 4/50 control users (8.0%, interval 3.2 to 18.8%) in each language, and 5/50 (`en`) and 8/50 (`roman_ur`) injected users with an insight for a pair that was not injected.
- Two runs with the same seed and policy gave files with the same SHA-256 (recorded in `docs/eval_reports/phase_c_traceability.md`; not re-run for this update).
- For the older day-based version with 100 + 100 users (decision `0006`, task 10.4): recall 100/100 in both languages and a false insight for 96/100 (`en`) and 95/100 (`roman_ur`) control users at `pi_0` 0.90. A separate day + none run with 100 + 100 users reproduced those figures with the new code.

**What it does not show (limits).**
- The data is synthetic. Real-user performance is unmeasured.
- The two languages differ only by the generator's random seed (and the language tag it writes), so the Roman Urdu rows are a second sample of the same process. They do not test Roman Urdu topic cues or emotion handling.
- The generator draws each message's emotion independently. Real messages on one day often share a mood, so message-level posteriors can be overconfident on real data, and this evaluation cannot show it.
- All policy values are placeholders. The shipped combination was chosen by the owner after the task 10.4 results of the day-based version on the same generator and the same seed, so its improvement is not an independent test.
- With 50 users per arm the intervals are wide (4/50 has a 95% Wilson interval of 3.2 to 18.8%).
- The Bonferroni-style correction guarantees no family-wise error rate (section 3.4).

---

# 9. Viva and Cross-Questioning Preparation (summary)

The full bank, with questions graded from basic to expert and detailed reasoning in each answer, is in `MindMate_AI_Viva_Question_Bank.md`. The answers you must be fluent in:

1. Why five core emotions, and how 28 fine labels become 5 (max aggregation, section 3.1.3).
2. What temperature scaling does and why it is fitted on validation, not test (section 3.6).
3. Why the LLM cannot affect safety (AST test, order, fixed response; section 5.6).
4. Why Roman Urdu has no result yet and why its frozen test set is contaminated (section 3.2).
5. Why accuracy alone is misleading here (imbalance, macro-F1; section 8.2).
6. What is not finished, and why (memory tiers, crisis content, LLM provider, live Supabase test, human review of the Phase C content; section 2.4).
7. Why Beta-Binomial and Mann-Kendall, what the Bonferroni-style correction is and is not, and how the ReasoningFrame and the grounding check keep the LLM from stating an unstated cause (sections 3.4, 3.5 and 5.8).
8. What the synthetic evaluation showed and what it did not show (section 8.10).
9. How the crisis path reaches the user, and why Help now works before login and consent (section 4.1.1).
10. What the frontend checks prove and what they do not: 435 tests, 88 captures, the traceability gaps (sections 2.4 and 4.1.1).

---

# 10. Final Defense Strategy

## 10.1 Two-minute introduction (script)

> "MindMate AI is a non-diagnostic wellbeing companion for English and Roman Urdu users. Most chatbots treat a guess about the user's emotion as a fact, let the language model improvise how to respond, and rely on that same model for safety. We designed MindMate the other way round. Every message passes through an independent safety layer first, which the language model cannot influence. A calibrated transformer then estimates the user's emotion. When confidence is low, MindMate asks instead of guessing. The response strategy and the type of reply come from versioned decision tables that a supervisor can read. The language model only writes the wording, and its output is checked against rules that forbid diagnosis, medication advice and invented causes. On a frozen English test set of 4,404 messages, our emotion component reaches 75.8% accuracy and a macro-F1 of 0.71, and calibration cut the calibration error from 0.13 to 0.02. It runs in about 19 milliseconds per message on a laptop CPU. The safety mechanism, the conversation layer, the database security, login and stored consent, and a reasoning engine over the user's stored history are implemented and tested with 731 automated backend tests and 48 frontend tests. That engine offers an observation only as a hedged question with the user's own words as evidence, and the user can reject it; it has been tested on synthetic users only. Roman Urdu emotion, the human-written crisis content, human review of the reasoning content and long-term memory are the remaining work."

## 10.2 End-to-end workflow explanation (for the panel)
Walk through diagram D2 (`MindMate_AI_Architecture_Diagrams.md`), using one English example such as "I am furious that they lied to me again." Measured locally: emotion `anger` with confidence 0.851, strategy `reflect`, dialogue act `discuss`. Then explain what the LLM receives, and what happens if it replies with a diagnosis (validator replaces it) or a mood question (regenerate once, then neutral template).

## 10.3 Demonstration sequence
1. Start backend and frontend (`uvicorn app.main:app` in `mindmate/backend`, `npm run dev` in `mindmate/frontend`).
2. Show the opener on an empty chat; point out that it is not a mood question.
3. Send a joyful English message, then an angry one; show the detected emotion in the API response (`/docs` on FastAPI shows the JSON) and explain the strategy.
4. Send "Everyone always ignores me" and show `challenge_gently`; send a similar line again to show the cooldown.
5. Show a Roman Urdu message giving `clarify` and explain why (no model yet), honestly.
6. Open `docs/eval_reports/emotion_en.md` and the confusion matrix.
7. Run `pytest -q` live (about 2.5 minutes, 153 seconds in the last run, because the Postgres-backed tests start their own database) to show 749 passing tests (the count recorded at `ec26418`; re-check it before the viva), including the two safety-independence tests.
8. Open `docs/eval_reports/synthetic_patterns.md`, show the four-combination table for one language and say that the data is synthetic. A live pattern insight cannot be produced by chatting in one sitting, because it needs at least 3 topic-days spread over at least 14 days of stored messages, so show it through the tests (`tests/test_insights.py`, `tests/test_insights_api.py`) instead.
9. Frontend without internet: run the sample mode (`vite --mode screenshot`) and open the `insight`, `crisis` and `trend` scenes; the exact commands and a fallback with the PNGs in `docs/defense/screens/` are in `MindMate_AI_Viva_Preparation_Pack.md`. Everything shown there is SAMPLE data.
10. **Risk:** if no LLM provider answers, replies will be templates. Prepare for this: either complete the live Cloudflare check before the viva (roadmap step 1), or present the template behaviour as the designed safe degradation, which it is.

## 10.4 Research contribution (how to phrase it)
"The combination of calibrated, uncertainty-gated emotion estimates, decision tables for strategy and dialogue acts, a safety layer that is architecturally independent of generation, and separate English and Roman Urdu evaluation was not found in the sources we reviewed." Then list the measured English results and the implemented safety architecture as the evidence.

## 10.5 Known limitations and honest responses

| Weakness | Honest answer |
|---|---|
| No Roman Urdu results | "The model exists and conversion is planned in Colab; we will report it on an independent hand-written set, because the public test corpus overlaps its training data." |
| Safety never triggers yet | "The mechanism is built and tested; the content must be written and reviewed by people, by design, so no machine-generated crisis phrases or invented helplines exist." |
| Not tested on a live Supabase project | "Login, persistence, consent and deletion are implemented and tested against mocks and an ephemeral Postgres with RLS; a live Supabase run is still to be done." |
| No memory tiers | "Memory is a flat, user-visible, editable list. The three-tier design is planned and not built." |
| LLM replies failing | "Cloudflare Workers AI is tried first, then the OpenRouter free chain; if none answers (rate limit, outage, no credentials) the system degrades to safe templates, which is the intended failure behaviour." |
| Easier English test set | "We state it: ambiguous comments were excluded during preparation, so real chat performance is likely lower." |
| Heuristic language ID | "It is a rule-based baseline; we will measure it on a labelled code-mixed sample." |
| Pattern and trend logic tested on synthetic users only | "The statistics reproduce hand-computed values, and on seeded synthetic users every injected pattern was found (50/50 per language) and 4/50 control users per language got a false insight with the shipped settings. No real user has been involved, the policy values are placeholders, and real data may behave worse because messages on one day share a mood (section 8.10)." |
| Reasoning content not reviewed by a human | "The topic cues, the concern list, the alternative explanations and the Roman Urdu validator patterns are drafts marked PENDING HUMAN REVIEW. The code provides loaders, schemas and tests; people must write and review the content." |
| No pattern insight for Roman Urdu users yet | "A pattern needs an emotion distribution, and the Roman Urdu emotion model is not wired in, so Roman Urdu messages are stored with topics but no emotion. Insights for them wait for that model." |
| Frontend criteria not met or not tested | "We wrote a requirements-to-tests report for the frontend. It lists criteria with no test, for example parts of keyboard, zoom and focus-contrast checks, and criteria the code does not meet yet: the crisis loader with a 60-second cache, a stale fallback and a 503 answer, and the gzip budget measurement. Two tests disagree with their criterion. The report is a reading of the tests, not a coverage measurement." |
| Roman Urdu interface text not reviewed | "The 247 Roman Urdu interface strings are a draft listed for a human reviewer; no reviewer is recorded yet." |
| No helpline is shown | "The path is built and tested end to end. The `crisis_resources` table is empty because people must supply and verify the helplines; we do not invent them." |
| Initial JavaScript above target | "It is about 157 kB gzip against a 130 kB target; the entry file is 60 kB, and the rest is the motion features and shared code. The owner approved a budget of 518,000 bytes and the reason is in decision 0007." |
| No screen reader or live-backend run by a person | "Accessibility was checked with tests and an automated harness for contrast, target size and overflow. Nobody has yet run a screen reader or the whole app against a live Supabase project." |

## 10.6 Difficult objections and responses

- **"This is just a chatbot with an API key."** Point to the orchestrator: the LLM is step 10 of 12. Safety, emotion, the patterns from stored evidence, strategy, dialogue acts and the ReasoningFrame are decided by our own modules before it is called, and its output is validated after. With no LLM at all, the pipeline still returns safe replies.
- **"You did not train any model, so where is the ML contribution?"** The contribution is the selection, verification, calibration and evaluation of a model for this task, together with the architecture that uses its uncertainty. Training was ruled out by constraints (CPU-only, storage), and the pre-trained model is pinned by revision and checksum.
- **"Why should we trust 75.8%?"** Explain the frozen, hash-verified test set, the interval, macro-F1, and the stated limitations (filtered test set, possible leakage UNVERIFIED).
- **"Isn't detecting emotions risky for vulnerable users?"** It is used only to choose how to respond, it is never shown as a label of the person, low confidence leads to a question, and safety does not depend on it.
- **"What happens if the model is wrong?"** At low confidence it asks; at higher confidence the reply is hedged and correctable; nuances are labelled unconfirmed; insights can be rejected and are then never offered again.
- **"Isn't your pattern detector just finding noise?"** On synthetic control users, who have no real pattern, the first day-based version without correction gave a false insight to 48/50 (`en`) and 50/50 (`roman_ur`) users. After counting messages and raising the bar with the number of tested pairs, 4/50 in both languages (8.0%, 95% interval 3.2 to 18.8%). That is better but not zero, it is synthetic data, the shipped combination was chosen after seeing the day-based results on the same generator, and real data may behave worse because messages on one day share a mood (section 8.10).

## 10.7 Questions likely from our actual implementation
- Why does the model get raw text but safety gets normalised text?
- Why is the clarify threshold 0.55, and how will you choose it properly?
- Why is `disgust` mapped to nothing?
- Why can a stub-based test show 16/16 when real replies all failed?
- How do you stop users injecting instructions through history?
- How is `/v1/chat` protected, and what risk remains? (It was unauthenticated before Phase B.)
- Why count messages and use a Bonferroni-style threshold, and is it a real Bonferroni correction?
- Why are "that's not right" corrections stored on the server?
- Why can no pattern insight appear for a Roman Urdu user yet?

Answers to each are in the question bank (Q57, Q75, Q77 and Q80 for the last four).