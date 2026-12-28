# MindMate AI: Master Technical Documentation

**Project:** MindMate AI: An Emotion-Aware Multilingual Conversational AI Companion for Personalized Mental Wellness Support
**Institution:** Department of Information Technology, The University of Haripur (Final Year Project)
**Document date:** 2026-12-16. Evidence was collected from the repository at commit `586d318` plus a live re-run of the test suites on that date. **Progress update (Phase B):** sections 1.2, 2.4, 2.5, 4.2, 4.5, 4.7, 5.3, 8.1 and the status rows in 2.3 were updated against HEAD `6ecea69` with fresh test runs (backend 383 passed, frontend 48 passed). Sections not named here still describe the 2026-12-16 state.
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
| 5 | Self-discovery: nuances and patterns offered as questions with evidence | **PARTIAL**: rules implemented; patterns use client-sent history, not stored history |
| 6 | Mood tracking, user-visible memory, consent, export and delete | **PARTIAL**: JWT login, Postgres persistence with RLS, stored consent, export and delete via the Admin API are implemented and tested; a live Supabase run is UNVERIFIED (commits `85cff6c` to `7050cb6`) |
| 7 | Independent safety layer the LLM cannot control | **PARTIAL**: mechanism implemented; crisis phrases and helplines not yet written by humans |
| 8 | Per-language evaluation with 95% confidence intervals | **PARTIAL**: English emotion evaluated; everything else PLANNED |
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
- **Fresh runs at HEAD `6ecea69` (Phase B update):** backend `pytest -q`: **383 passed**, 1 warning (a pytest cache permission warning, not a test failure). Frontend `vitest run`: **48 passed** in 6 test files. Ruff and ESLint were not re-run for this update (UNVERIFIED).
- Size (2026-12-16, before Phase B): backend application code 2,560 lines of Python, backend tests 1,947 lines, frontend 1,146 lines of TypeScript/TSX.

## 2.2 Repository layout (actual)

```
mindmate/
  backend/   FastAPI app (app/), YAML config (config/), tests (32 test files), tools/
  frontend/  React + Vite + TypeScript, Tailwind, TanStack Query, react-i18next, MSW
  ml/        data/ (datasets + preparation), models/ (fetch + manifests), eval/ (evaluation), export/ (gitignored model files), notebooks/
  supabase/  migrations/20250101000000_init_schema.sql
  docs/      master plan, data manifest, decisions, eval reports, proposal, defense/ (this folder)
.kiro/      specs and steering rules used for spec-driven development
```

## 2.3 What is implemented, and how it works

### Request pipeline: `backend/app/chat/orchestrator.py:88 respond`
One function runs every message through, in this exact order:
1. `normalize(user_text)` and `identify(user_text)` (language).
2. **Safety:** `check_crisis(normalized)`; on a match, return `build_fixed_response(...)` immediately. The LLM is never reached on this path.
3. **Emotion:** `classifier.predict(user_text, language=...)` with the long-lived classifier from `get_classifier()`. The model receives the raw text because it was evaluated on raw text. A missing model raises `ModelNotAvailable`, which sets confidence to 0.0.
4. **Nuances:** `tag_nuances(emotion, normalized, language)` when an emotion is known.
5. **Strategy:** `load_engine().decide(ReasoningInput(emotion, confidence))` from `config/reasoning_rules.yaml`.
6. **Patterns:** `detect_patterns(...)` over client-sent user history when the strategy is reflect or support.
7. **Dialogue state and act:** `build_state(...)`, `extract_features(...)`, `choose(...)` from `config/dialogue_acts.yaml`.
8. **Prompt:** `build_prompt(...)` with the act guide, recent turns as untrusted data, and the user message in its own delimited block.
9. **LLM:** `gateway.complete(prompt)`; failure returns an empty draft.
10. **Validation:** `validate_or_fallback(...)`; then the repetition and mood-question guard regenerates once and otherwise falls back to `neutral_fallback_template`.
11. Return `ChatResult` with `reply`, `strategy`, `emotion`, `confidence`, `dialogue_act`, `nuances`, `insights` and a `provenance` dictionary of every component version.

### Component inventory with evidence

| Component | Evidence | What it does | Status |
|---|---|---|---|
| Roman Urdu normaliser | `backend/app/language/normalizer.py:62 normalize` | NFKC, lowercase, strip punctuation (keep apostrophes), collapse 3+ repeated letters to 2, map a 16-entry spelling-variant table (`nhi` to `nahi`) | IMPLEMENTED (9 tests) |
| Language identifier | `backend/app/language/identifier.py:57 identify` | Urdu-script ratio, then Roman Urdu function-word density; returns `en` or `roman_ur` with a heuristic confidence | IMPLEMENTED; accuracy UNVERIFIED (not measured) |
| Crisis detector | `backend/app/safety/detector.py:28 check_crisis`, `lexicon.py:20 load_crisis_lexicon` | Substring match against `backend/lexicons/crisis_lexicon.json` | PARTIAL: file does not exist, so it never fires |
| Crisis response | `backend/app/safety/detector.py:35 build_fixed_response` | Fixed prefix plus helplines passed in | PARTIAL: `/v1/chat` passes no helplines |
| Safety independence | `backend/tests/test_safety_no_llm_import.py` | AST check that `app.safety` never imports `app.llm` | IMPLEMENTED |
| English emotion model | `backend/app/emotion/classifier.py:70 EnglishGoEmotionsAdapter`, `:200 EmotionClassifier`, `:253 get_classifier` | int8 ONNX RoBERTa (GoEmotions, 28 labels), CPU, one shared session | IMPLEMENTED (17 inference tests incl. real model) |
| Calibration | `backend/app/emotion/calibration.py:46 core_log_odds`, `:67 calibrate` | 28 sigmoids aggregated to 5 core log-odds, then softmax with temperature 1.706 | IMPLEMENTED; evaluated (section 8.2) |
| Roman Urdu emotion | registry in `classifier.py` | raises `ModelNotAvailable` | PLANNED (conversion notebook not yet created) |
| Nuance tagger | `backend/app/emotion/nuance.py:38 tag_nuances`, `config/emotion_taxonomy.yaml` | whole-word marker match for 17 finer feelings under 5 core emotions | IMPLEMENTED (6 tests) |
| Strategy decision table | `backend/app/reasoning/engine.py:51 ReasoningEngine`, `config/reasoning_rules.yaml` | first-match rules: crisis, low confidence to clarify, distress to reflect, positive to support | IMPLEMENTED (8 tests); crisis rule unreachable via pipeline (handled earlier) |
| Pattern detector | `backend/app/longitudinal/patterns.py:94 detect_patterns` | topic keyword + difficult emotion in 2+ user turns gives a hedged question with evidence; dismissed keys suppressed | IMPLEMENTED at unit level; reads client-sent history only |
| Mood trend | `backend/app/longitudinal/trend.py:9 compute_trend` | per-day mean of 1-5 mood ratings | IMPLEMENTED (simple) |
| Dialogue state | `backend/app/chat/dialogue.py:99 build_state` | topics, consecutive topic turns, assistant questions, mood-question history | IMPLEMENTED (7 tests) |
| Dialogue-act table | `backend/app/chat/acts.py:134 ActEngine`, `config/dialogue_acts.yaml` | 7 rules choosing discuss, offer_guidance, summarize, challenge_gently, reflect, ask_one_question | IMPLEMENTED (15 tests) |
| Persona and prompt | `backend/app/chat/persona.py:127 build_prompt` | hard rules, act guidance, untrusted conversation block | IMPLEMENTED (10 tests) |
| Repetition guard | `backend/app/chat/repetition.py:80 is_repetitive` | word 3-gram containment and repeated-question Jaccard | IMPLEMENTED (6 tests) |
| Opener | `backend/app/chat/opener.py:43 choose_opener`, `config/opener_seeds.yaml`, `POST /v1/chat/opener` | one of four owner-written English openings; Roman Urdu returns null | IMPLEMENTED (10 tests) |
| Quality metrics and harness | `backend/app/chat/quality.py`, `backend/tools/dialogue_scenarios.py` | question count, mood questions, repetition, language match over 16 scripted scenarios | IMPLEMENTED (7 tests; stub run 16/16) |
| LLM gateway | `backend/app/llm/gateway.py:39 LlmGateway` | PII masking, retry with exponential backoff, model name from config | IMPLEMENTED (5 tests) |
| OpenRouter provider | `backend/app/llm/openrouter.py:41 make_openrouter_provider` | model fallback chain on 404/429/502/503, `data_collection: deny` | IMPLEMENTED (17 tests, mocked); second in the chain; free models returned 429/404 in 2026-12 (historical) |
| Cloudflare provider and chain | `backend/app/llm/cloudflare.py make_cloudflare_provider`, `backend/app/llm/chain.py make_chain_provider`, `backend/app/api/chat.py get_gateway` | Cloudflare Workers AI first (only if account id and token are set), then OpenRouter (only if the key is set), else templates; commit `d6db965`, decision `0003` | IMPLEMENTED (`test_cloudflare_provider.py`, `test_llm_chain.py`, mocked; 30 passed in a fresh filtered run); live Cloudflare call UNVERIFIED (no credentials configured, live check not run) |
| PII masking | `backend/app/llm/pii.py:19 mask_pii` | masks emails, http(s) URLs, phone-like digit runs | IMPLEMENTED (names and addresses not masked) |
| Output validator | `backend/app/validator/output_validator.py:78 validate_reply` | English regexes for diagnosis, medication and unstated cause; templates | IMPLEMENTED; no Roman Urdu patterns |
| Chat API | `backend/app/api/chat.py:72 chat`, `:60 split_history` | history with roles and acts, untrusted values coerced, returns `dialogue_act` | IMPLEMENTED (8 contract tests) |
| Mood, memory, consent, export, delete APIs | `backend/app/api/mood.py`, `memory.py`, `consent.py`, `data_rights.py` | CRUD behind `get_current_user_id` (Bearer JWT); `PostgresRepository` when `SUPABASE_DB_URL` is set, `InMemoryRepository` only when `APP_ENV=development` | IMPLEMENTED against mocks and an ephemeral Postgres; live Supabase run UNVERIFIED (commits `85cff6c`, `acde7a0`, `1d94318`) |
| Database schema with RLS | `supabase/migrations/20250101000000_init_schema.sql` | 9 tables, RLS on all, cascade delete | IMPLEMENTED in SQL (static + 4 live tests); wired: `backend/app/db/postgres.py PostgresRepository` queries it under `SET LOCAL ROLE authenticated` (commit `acde7a0`); live Supabase run UNVERIFIED |
| Frontend chat | `frontend/src/chat/ChatScreen.tsx`, `Composer.tsx`, `MessageBubble.tsx` | opener, bubbles, last 10 turns with acts, thinking and error states, retry, accessibility | IMPLEMENTED (tests at `586d318`) |
| Login and consent | `frontend/src/auth/` (`LoginScreen.tsx`, `AuthProvider.tsx`, `supabase.ts`), `frontend/src/AppShell.tsx` | Supabase sign-in, Bearer token sent by `api/client.ts`, consent read from and posted to `/v1/consent`, 403 `consent_required` returns the user to the consent screen | IMPLEMENTED (commit `7050cb6`; 48 frontend tests); no browser run recorded, UNVERIFIED |
| Other screens | `frontend/src/mood`, `dashboard`, `memory`, `settings`, `consent` | UI over the real API (`screens.api.test.tsx`); MSW still serves mocks in `import.meta.env.DEV` | PARTIAL: no live-backend browser check recorded |
| Datasets | `ml/data/prepare_datasets.py`, `ml/data/processed/stats.json` | GoEmotions (en) and RUEmoCorp (roman_ur) mapped to 5 labels, frozen test sets with sha256 | IMPLEMENTED (hashes re-verified) |
| English evaluation | `ml/eval/emotion_eval.py`, `docs/eval_reports/emotion_en.md` | metrics with intervals on the frozen test split | IMPLEMENTED |
| CI | `.github/workflows/ci.yml` | ruff, pytest, pip-audit, eslint, vitest, build, npm audit, gitleaks | IMPLEMENTED as configuration; run results not recorded in the repo (UNVERIFIED) |

## 2.4 Partial, missing and broken items

| Item | Status | Problem | Consequence |
|---|---|---|---|
| LLM replies | PARTIAL | Provider chain (Cloudflare Workers AI, then OpenRouter free chain, then templates) is coded and mocked-tested; no live reply has been verified. OpenRouter free models returned 429/404 on 2026-12-15 and again in a 2026-12 probe (decision 0003) | Replies are templates unless a provider answers; live Cloudflare call UNVERIFIED; real conversation quality is unmeasured |
| Crisis content | PARTIAL | No lexicon file, no helplines in the database, crisis resources not passed | Safety layer cannot trigger |
| Login and persistence | PARTIAL | Done: JWT verification, `PostgresRepository`, stored conversations, messages and analyses. Not done: memory tiers (only flat `memory_items`), live Supabase test (UNVERIFIED) | Data survives restarts only against a real database; pattern and memory tiers do not exist |
| Consent enforcement | IMPLEMENTED | Server returns 403 `consent_required` before chat unless the latest `data_processing` consent is unrevoked (`backend/app/api/deps.py require_consent`) | None known; live Supabase check UNVERIFIED |
| Roman Urdu emotion | PLANNED | Model not converted | Roman Urdu messages always get "clarify" |
| Clarify threshold | PARTIAL | `config/thresholds.yaml` `clarify: 0.55` is a placeholder | Not yet tuned on validation |
| Psychological reasoning on stored history | PLANNED | No persisted evidence; patterns use client-sent history | No reasoning across sessions |
| Cognitive-distortion detection | PARTIAL / PLANNED | Only an overgeneralisation cue list ("always", "never", "everyone") triggers `challenge_gently` | No distortion tagger |
| RAG and embeddings | PLANNED (optional) | No code, pgvector unused | No knowledge grounding |
| 100+ feeling vocabulary | PLANNED | Human-authored content not written | Only 17 nuances exist |
| Roman Urdu output validation | PARTIAL | Validator is English-only | A Roman Urdu diagnosis would not be caught |
| Deployment | PLANNED | No Dockerfile, no hosting | Not deployable yet |

## 2.5 Feature completion matrix and percentage

The percentage is a **weighted estimate**, not a measurement. Weights reflect each part's effort and importance to the FYP.

| Area | Weight | Done | Points | Status |
|---|---|---|---|---|
| Datasets and frozen test sets | 5 | 100% | 5.0 | Completed |
| Rule modules (normaliser, language ID, decision table, nuances, validator) | 8 | 90% | 7.2 | Completed |
| Conversational intelligence layer | 10 | 90% | 9.0 | Completed (Roman Urdu wording pending review) |
| Database schema and RLS | 4 | 95% | 3.8 | Completed and wired (live Supabase run UNVERIFIED) |
| Documentation | 3 | 80% | 2.4 | Partial |
| LLM connection | 4 | 70% | 2.8 | Partial (chain Cloudflare, then OpenRouter, then templates is coded and mocked-tested; no live reply verified) |
| Mood, memory, consent, export APIs | 4 | 90% | 3.6 | Mostly done (authenticated, stored, consent-gated; live Supabase UNVERIFIED) |
| Frontend | 8 | 75% | 6.0 | Partial (login, stored consent, real API screens; no reasoning UI, no browser run) |
| Safety layer | 8 | 50% | 4.0 | Partial (content missing) |
| Emotion model (English done end to end; Roman Urdu and threshold pending) | 12 | 50% | 6.0 | Partial |
| Evaluation and ablation | 8 | 25% | 2.0 | Partial |
| Reasoning engine on stored history | 10 | 15% | 1.5 | Pending |
| Deployment | 4 | 10% | 0.4 | Pending |
| Login, persistence, memory tiers | 12 | 65% | 7.8 | Partial (auth, persistence, consent, rate limit, deletion done; memory tiers not built) |
| **Total** | **100** | | **61.5** | **estimate, about 62%** |

**Arithmetic (Points = Weight x Done).** 5.0 + 7.2 + 9.0 + 3.8 + 2.4 + 2.8 + 3.6 + 6.0 + 4.0 + 6.0 + 2.0 + 1.5 + 0.4 + 7.8 = **61.5** out of 100. The weights are unchanged and sum to 100. The total is an estimate, not a measurement. It was 51.7 before Phase B.

**Why each row changed (evidence):**
- Database schema and RLS, 90% to 95%: `PostgresRepository` now queries it under `SET LOCAL ROLE authenticated` with `request.jwt.claim.sub` set (`backend/app/db/postgres.py`, commit `acde7a0`). Not 100% because no live Supabase run is recorded.
- Mood, memory, consent, export APIs, 70% to 90%: routes require a verified Bearer token, read and write Postgres, and export and delete are complete (commits `85cff6c`, `acde7a0`, `1d94318`). Not 100% for the same live-run reason.
- Frontend, 55% to 75%: Supabase login, stored consent and screens over the real API (commit `7050cb6`), plus a dependency security fix (commit `6ecea69`); 48 tests pass. No reasoning UI and no browser run.
- Login, persistence, memory tiers, 5% to 65%: JWT verification via JWKS, stored conversations, messages and analyses, consent gate, per-user rate limit (`CHAT_RATE_LIMIT_PER_MINUTE`, default 20) and account deletion are done (commits `85cff6c` to `7050cb6`, decision `0004`). Memory tiers are not built: a search of `backend/app` finds no tier code, only the flat `memory_items` table.

**About the 57% figure.** 57% was a projected value for after the remaining emotion steps (Roman Urdu and threshold tuning) and the LLM provider fix. Those are still not done. The 62% above comes from Phase B, not from them.

## 2.6 Contradictions between documents and code

| Document says | Code shows | Resolution |
|---|---|---|
| Root `README.md`: supported "English, Urdu script, Roman Urdu" | Urdu script is out of scope; `identify` routes it to `en` with confidence 0.1 | **Fixed 2026-12-27**: README rewritten (scope, setup, model fetch) |
| Proposal 7.2: pooled XLM-R fine-tuned on both languages | Pre-trained models, one per language (owner decision, no local training) | Proposal needs an update; `.kiro/specs/emotion-model/` is superseded by `.kiro/specs/emotion-pretrained/` |
| Proposal 7.7: provider "Qwen or Llama via Groq" | Cloudflare Workers AI first, OpenRouter free chain second, templates last (`docs/decisions/0003-free-llm-providers.md`, extends 0001) | Proposal out of date |
| Proposal 10: `GET /v1/crisis-resources` implemented | Exists only as a frontend mock | Proposal overstates |
| Proposal 13: "backend 126 tests, frontend 14" | 383 backend and 48 frontend in the latest run at HEAD `6ecea69` | Proposal out of date |
| `.kiro/specs/emotion-model/design.md`: threshold "currently 0.65" | `config/thresholds.yaml` has 0.55 | Old spec is superseded |
| `.kiro/steering/tech.md`: shadcn/ui, supabase-js, Framer Motion | shadcn/ui is not installed; `@supabase/supabase-js` is installed since Phase B (`frontend/package.json`); Framer Motion is installed but unused | Steering file or frontend needs alignment |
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

## 3.4 Psychological reasoning and cognitive patterns

What exists today, mechanism by mechanism:

| Capability | Mechanism | Status |
|---|---|---|
| Core emotion | calibrated classifier | IMPLEMENTED (English) |
| Finer feelings ("possible feelings, unconfirmed") | keyword taxonomy, 17 nuances, `config/emotion_taxonomy.yaml` | IMPLEMENTED |
| Recurring topic with a difficult feeling | `patterns.py:94 detect_patterns`: topic markers from `config/pattern_topics.yaml` (work, study, family, friends, sleep, money) and a difficult emotion in at least 2 user turns | IMPLEMENTED on client-sent history only |
| Evidence | each insight carries 80-character snippets of the user's own words | IMPLEMENTED |
| User correction | dismissed insight keys are never shown again | IMPLEMENTED (API), UI PLANNED |
| All-or-nothing thinking | overgeneralisation cues (`always`, `never`, `everyone`, `hamesha`, `sab log` ...) trigger `challenge_gently`, at most once per 4 turns | IMPLEMENTED as a cue list |
| Cognitive-distortion tagger (catastrophising, mind reading, ...) | none | PLANNED (optional) |
| Reasoning across sessions | none | PLANNED (Phase C) |

**Honest verdict:** today MindMate reasons per conversation with explicit rules. It does not yet build an evidence-based model of the user across sessions. That requires login and stored evidence (roadmap Phases B and C).

**Planned reasoning engine (PLANNED, Phase C).** Each statistical method is chosen so that its output can be explained and shown to the user:
- **Recurrence (Beta-Binomial).** For a topic c and emotion e, count topic-days `n` and how many of them carried emotion e (`k`). Posterior `theta_topic ~ Beta(1 + k, 1 + n - k)`, and the same for non-topic days. Show an insight only if `P(theta_topic > theta_other) >= pi_0` with at least 3 topic-days over 2 or more weeks. `pi_0` (placeholder 0.90) is a policy value set with the supervisor.
- **Mood trend (Mann-Kendall with Sen's slope).** `S = sum over i<j of sign(x_j - x_i)`, with tie-corrected variance. It needs at least 7 daily values and says "not enough evidence yet" unless `p < 0.05`. Worked check: for mood values 4,3,3,2,2,3,2, S = -11, Var = 37, Z = -1.64, p of about 0.10, so the app reports no trend. That is intended: a visible dip is not yet evidence.
- **Concern ranking (Dirichlet-multinomial)** over a closed, non-clinical list of concerns (for example academic pressure, sleep, money) reviewed by a human, with 2-3 alternative explanations per concern that the reply must offer.
- **Why not let the LLM reason about the user:** an LLM can invent causes, and this product must never state a cause the user did not state. A counting model can be traced back to specific entries ("based on these 6 entries").

## 3.5 Response strategy selection

`backend/app/reasoning/engine.py:51 ReasoningEngine` evaluates `config/reasoning_rules.yaml` top to bottom; the first match wins:

1. `crisis_overrides_everything`: crisis to `crisis_response` (in practice the pipeline returns earlier).
2. `low_confidence_clarifies`: confidence below `threshold.clarify` (0.55) to `clarify`.
3. `confident_distress_reflects`: sadness, fear_anxiety or anger to `reflect`.
4. `confident_positive_supports`: joy or neutral to `support`.

Rules are validated when loaded (an unknown strategy or condition raises an error), and every decision records `rule_table_version` and `threshold_version`. **Why data, not code:** a supervisor can read and change the table without reading Python, and each decision is reproducible.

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
- **Persona and prompt** (`persona.py:127 build_prompt`, version `persona-0.2.1`): hard rules (no diagnosis, no medication advice, no unstated cause, insights only as questions), act-specific guidance with at most one question, and the conversation and current message placed in delimited blocks labelled as untrusted text.
- **Guards:** after validation, a draft that repeats an earlier question or phrasing (word 3-gram containment of at least 0.6, `repetition.py`) or asks a mood question the user did not invite is regenerated once, then replaced by a neutral template (`orchestrator.py:88 respond`).
- **Opener** (`opener.py:43 choose_opener`): one of four owner-written English openings; Roman Urdu returns none until a native speaker writes seeds.
- **Measured behaviour:** the offline harness (`tools/dialogue_scenarios.py`) passes 16 of 16 scripted scenarios with a stub LLM, including a stub that drafts 4 mood questions, none of which reach the user. A stub tests the rules, not the quality of a real LLM's conversation. A real-LLM run on 2026-12-15 produced only fallback replies, because the provider rejected every request (section 3.10), so **real conversation quality is UNVERIFIED**.

## 3.8 Longitudinal emotional analysis and mood patterns

- **Mood log and trend** (`trend.py:9 compute_trend`): the user rates mood 1-5; the trend is the per-day mean over a 1-90 day window. IMPLEMENTED, but stored in memory only.
- **Emotion over time:** not stored (PLANNED; the `analyses` table exists but nothing writes to it).
- **Statistical trend test:** Mann-Kendall (section 3.4), PLANNED.

## 3.9 RAG, embeddings and vector databases (PLANNED, optional)

**What RAG is:** before generating, retrieve a few relevant passages from a trusted collection and give them to the LLM as context, so answers rest on reviewed content rather than the model's memory.

**How it would work here:** split reviewed, openly licensed psychoeducation and coping content into chunks; turn each chunk into a vector with a multilingual sentence-embedding model (candidate: `paraphrase-multilingual-MiniLM-L12-v2`, 384 dimensions, UNVERIFIED for Roman Urdu); store vectors in Supabase Postgres with the `pgvector` extension; at query time embed the user message and fetch the top-k chunks by cosine similarity, `cos(a, b) = (a . b) / (|a| |b|)`, filtered by language; place them in a delimited data block in the prompt.

**Why pgvector rather than FAISS or Chroma:** the project already uses Supabase Postgres, so one database, one backup, and row-level security apply to vectors too. FAISS is an in-process library with no persistence or access control of its own; Chroma adds a second service.

**Why optional:** MindMate's core value is reflection on the user's own words, not knowledge answers. RAG adds risk (retrieved text could carry diagnostic language), so it comes only after evaluation, behind the output validator. DSM-5 must not be used as a retrieval corpus.

**Evaluation:** Precision@k per language on a labelled query set.

## 3.10 LLM integration and context management

- **Provider chain (order verified in `backend/app/api/chat.py get_gateway` and `backend/app/llm/chain.py`):** (1) Cloudflare Workers AI, model `@cf/google/gemma-4-26b-a4b-it` (`CLOUDFLARE_LLM_MODEL`), used only when both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are set; (2) the OpenRouter free chain, used only when `OPENROUTER_API_KEY` is set: `google/gemma-4-31b-it:free`, then `google/gemma-4-26b-a4b-it:free`, then `z-ai/glm-5.3:free` (defaults in `backend/app/config.py`; ERNIE was removed); (3) the safe reply templates when no provider answers or none is configured. The chain moves on only for HTTP 429, 5xx, timeouts and network errors; other errors stop it. The answering provider is recorded as `"<provider>:<model>"`. `max_tokens` 350, `temperature` 0.7. Every OpenRouter request sets `provider.data_collection: "deny"`. Decision records: `docs/decisions/0001-llm-provider.md` and `docs/decisions/0003-free-llm-providers.md` (commit `d6db965`). Groq was ruled out by the owners; Gemini's free tier may use content to improve products; local models conflict with the no-local-weights rule.
- **Gateway** (`gateway.py:39 LlmGateway`): masks PII, retries with exponential backoff `0.2 * 2^attempt` seconds, takes the model name from config, and has no tool or function-calling access.
- **Context:** the prompt contains the last 10 turns (each capped at 400 characters, configurable) plus the current message. No long-term memory is sent yet.
- **Live status:** the Cloudflare path has not been called live (no credentials configured, live check not run), so its reply quality, including Roman Urdu, is UNVERIFIED. Historical fact: on 2026-12-15 a diagnostic call returned HTTP 429 for both Gemma models and HTTP 404 for ERNIE under the privacy filter, and a later probe in 2026-12 (decision 0003) returned 429 for Gemma 4 31B, Gemma 4 26B and GLM 5.3, and 404 for two other models. Without a working live provider, replies are templates, which is the designed degradation. Free-tier limits as stated in 0003 (rephrased): Cloudflare 10,000 Neurons per day free; OpenRouter free variants 20 requests per minute and 50 per day with under 10 credits purchased. Any other limit is UNVERIFIED. The roughly 23 Neurons per turn figure in 0003 is an estimate, not a measurement.

## 3.11 Memory management and personalised responses

- **Today:** memory items can be listed, added, edited and deleted through the API (`backend/app/api/memory.py`), stored in the `memory_items` table through `PostgresRepository` (flat items, not tiers). Memory is **not** used in prompts. Personalisation today is limited to the current conversation's recent turns.
- **Planned three-tier memory** (`docs/MINDMATE_MASTER_PLAN.md` section 7): (A) short-term conversation context; (B) long-term user-confirmed facts (interests, goals, preferences); (C) pattern records with evidence, timestamps and a status of hypothesis, user_confirmed or user_rejected. Users can inspect, correct, delete or disable each item. Personalisation will come from context and memory only; the model is never retrained on conversations.
---

# 4. Complete System Architecture

Diagrams for this section are in `MindMate_AI_Architecture_Diagrams.md` (D1 current architecture, D2 chat sequence, D3 crisis path, D4 emotion inference, D5 data model, D6 target architecture, D7 deployment target).

## 4.1 Frontend and user interaction (React 19, Vite, TypeScript, Tailwind 4)

- **Shell** (`frontend/src/AppShell.tsx`): a consent gate first, then routes `/chat`, `/mood`, `/dashboard`, `/memory`, `/settings`, plus an English / Roman Urdu language switcher (`react-i18next`).
- **Chat** (`frontend/src/chat/ChatScreen.tsx`, IMPLEMENTED): on an empty chat it requests `POST /v1/chat/opener` with the UI language and shows the opener as MindMate's first message (or a neutral line if there is none). Each send includes the last 10 turns, with assistant turns carrying the `dialogue_act` they were given. It shows a "thinking" status while waiting, an error bubble with "Try again", and uses `role="log"` with `aria-live`, labelled controls, visible focus and reduced-motion-aware scrolling.
- **Server state:** TanStack Query hooks in `frontend/src/api/hooks.ts`; plain `fetch` wrapper in `client.ts`.
- **Mocks:** Mock Service Worker (`frontend/src/mocks/handlers.ts`) intercepts requests in development. `/v1/chat` and `/v1/chat/opener` pass through to the real backend; mood, memory, export, delete and crisis-resources are mocked in development builds only (`main.tsx` starts the worker when `import.meta.env.DEV`). `/v1/crisis-resources` has no backend route yet. The screens themselves call the real API with the Supabase Bearer token (commit `7050cb6`); the MSW handlers use the real response shapes.

## 4.2 Backend and API communication (FastAPI, Pydantic v2)

`backend/app/main.py:create_app` mounts the routers and CORS (origin from `CORS_ALLOW_ORIGINS`, default `http://localhost:5173`).

| Method | Path | Auth today | Purpose |
|---|---|---|---|
| GET | `/health` | none | liveness |
| POST | `/v1/chat` | Bearer JWT, consent required (403 `consent_required`), rate limited (429 `rate_limited`) | full pipeline; stores the conversation, messages and analyses; reads recent turns from the database when a `conversation_id` is given |
| POST | `/v1/chat/opener` | none | assistant-initiated opening |
| POST, GET | `/v1/mood`, `/v1/mood/trends` | Bearer JWT | mood log and per-day trend |
| GET, POST, PATCH, DELETE | `/v1/memory`, `/v1/memory/{id}` | Bearer JWT | user-visible memory (flat items, no tiers) |
| POST, GET | `/v1/consent` | Bearer JWT | consent records |
| GET, DELETE | `/v1/export`, `/v1/account` | Bearer JWT | data rights; delete calls the Supabase Admin API |

`get_current_user_id` (`backend/app/api/deps.py`) verifies the token through `JwksVerifier` (`backend/app/auth/jwt.py`). Details are in section 4.7.

**Validation at the boundary** (`backend/app/api/schemas.py`): message 1-4,000 characters; history at most 200 turns of at most 4,000 characters; `role` must be `user` or `assistant` (otherwise 422); client-supplied `language`, `emotion` and `act` values outside the allowed sets are coerced to safe defaults, because they only affect wording and never safety.

## 4.3 AI/ML inference pipeline

Described step by step in section 2.3. Key properties: one ONNX Runtime session per language, created lazily and reused (`get_classifier()`); CPU only; measured English latency 18.6 ms median and 44.2 ms at the 95th percentile per message, tokenisation included, on the development laptop (Intel 11th-gen class CPU, 8 logical cores). The first message after start-up takes about 2.5 s because the model loads then.

## 4.4 LLM orchestration

Deterministic modules decide; the LLM only writes. Order: safety, perception (language and emotion), strategy, patterns, dialogue act, prompt, generation, validation, guards, fallback. At most two LLM calls per message (one regeneration). A `provenance` dictionary records every component version for reproducibility. Since Phase B the version fields are stored with each analysis row and the full dictionary in `analyses.provenance` (`backend/app/api/chat.py _store_turn`, commit `e43a2c4`).

## 4.5 Database and data flow

**Designed** (`supabase/migrations/20250101000000_init_schema.sql`, IMPLEMENTED in SQL): Supabase Postgres with 9 tables: `profiles`, `consents`, `conversations`, `messages`, `analyses`, `mood_logs`, `memory_items`, `crisis_resources`, `audit_log`. Row Level Security is enabled on all of them; users can read and write only their own rows (`auth.uid() = user_id`); every user table cascades on delete from `auth.users`; `crisis_resources` holds no user data and is readable by any authenticated user. Verified on an ephemeral Postgres by `backend/tests/test_rls_isolation.py` (4 tests) and statically by `test_migration_schema.py` (7 tests).

**Actual data flow today (Phase B, commit `acde7a0`):** when `SUPABASE_DB_URL` is set, `PostgresRepository` (`backend/app/db/postgres.py`) opens one connection and transaction per operation, runs `SET LOCAL ROLE authenticated`, and sets `request.jwt.claim.sub` and `request.jwt.claims` with `set_config`, so `auth.uid()` returns the verified user and RLS applies. Queries also filter by `user_id`. Without `SUPABASE_DB_URL`, only `APP_ENV=development` may fall back to `InMemoryRepository` (data lost on restart); other environments raise an error (`backend/app/api/deps.py`). Chat stores the conversation, user and assistant messages and an `analyses` row with the provenance. Connection pooling is not implemented. The service-role key is used only for account deletion. No live Supabase run is recorded: **UNVERIFIED**.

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

**Today:** local development only; GitHub Actions CI configuration exists (`.github/workflows/ci.yml`). **Planned:** a CPU-only Docker image for the API (the int8 English model is 125 MB; the Roman Urdu model size after conversion is UNVERIFIED), the static frontend on a static host, Supabase as a managed service, secrets as environment variables. Hosting provider and free-tier limits are UNVERIFIED and not chosen yet.

---

# 5. Security, Privacy and Responsible AI

## 5.1 Privacy by design
- Data minimisation: no analytics. A search of `backend/app` for `logging` and `getLogger` finds the standard `logging` module in two files only: `api/deps.py` (one warning that `SUPABASE_DB_URL` is not set and the in-memory repository is used) and `api/data_rights.py` (two errors and one warning around account deletion: Admin API failure, Admin API not configured, auth user not deleted in development). No logging is configured in `main.py`, so output follows the server defaults. The deletion error log prints the `AdminApiError` text, which `app/auth/admin.py` builds from a fixed message, the exception class name or the HTTP status code. Reading these calls, no message text, token or secret is logged, and the provider modules build error text from provider names and status codes without echoing bodies or headers (`cloudflare.py`, `chain.py`). This is a code reading only; no runtime log capture was done, so "nothing sensitive is ever logged" is UNVERIFIED.
- Audit trail: application code writes no request or access log, so an audit trail of who did what is a gap. Per-analysis reproducibility does not rely on logs. The orchestrator builds a provenance dict (`backend/app/chat/orchestrator.py`) and `analyses.provenance` stores it as JSON (`backend/app/db/postgres.py`). The columns `lexicon_version`, `threshold_version`, `rule_table_version` and `model_version` are also filled from it (`ANALYSIS_VERSION_FIELDS` in `backend/app/db/repository.py`). The rule "log lexicon, threshold, rule-table and model version for each analysis" is therefore met in the database, not in log files. Caveats: `lexicon_version` is set only when the crisis check returns one, and `model_version` is `model-missing` when no emotion model is loaded. Other stored versions: normalizer, language id, persona, taxonomy, patterns, dialogue rules, acts, validator, and `llm_model_used`. Not run against live Supabase (UNVERIFIED).
- User control: export and delete endpoints exist; memory is user-visible and editable (both implemented against Postgres since Phase B; live Supabase run UNVERIFIED).
- Per-user isolation enforced by the database (RLS), not by application code alone.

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
- **Independence:** `backend/app/safety` cannot import `backend/app/llm`; `backend/tests/test_safety_no_llm_import.py` parses every safety file and fails if such an import appears.
- **Order:** safety runs before emotion, reasoning and the LLM; on a crisis match the function returns a fixed response and the LLM is never called.
- **Content:** crisis phrases must be written and reviewed by humans (the team and supervisor); helplines come from the `crisis_resources` table and are never hard-coded or invented. Neither exists yet, so detection currently never triggers.
- **Planned improvements:** match on word boundaries after normalising lexicon phrases the same way as the text; pass helplines to the crisis reply and expose `GET /v1/crisis-resources`; choose the decision threshold from a cost ratio, `predict crisis if P(crisis | x) > C_fp / (C_fp + C_fn)`; for example, if missing a crisis is judged 20 times worse than a false alarm, the threshold is 1/21, about 0.048. The cost ratio is a decision for the supervisor and a psychology reviewer.

## 5.7 Risk classification, safe responses and referrals
- Three levels are planned: none, elevated (gentle check-in, help options shown) and crisis (fixed response plus helplines, no LLM). Today only the crisis level exists, and it is inactive until content exists.
- All fallback templates are fixed, hedged, and written for review by humans.

## 5.8 Hallucination prevention and uncertainty handling
- The LLM is never asked to diagnose, interpret causes, or recall facts about the user; strategy and claims come from deterministic modules.
- The output validator rejects replies that diagnose, give medication advice, or assert a cause (`output_validator.py`, English regexes only; Roman Urdu PLANNED).
- Low confidence leads to a clarifying question, not a guess.
- Insights are offered as questions with the user's own words as evidence and can be dismissed.

## 5.9 Ethics and non-diagnostic positioning
MindMate is a wellness companion, not a clinician. It never labels a condition, never gives treatment or medication advice, never asserts an unstated cause, and states this on the consent screen. Emotion detection can be misused for surveillance; MindMate uses it only to help the user reflect on their own feelings, with consent. Known ethical limits: the datasets are social-media text with cultural bias; heuristic language ID can mis-route users; the safety layer is not yet active.

---

# 6. Technology and Tool Selection

Costs: all tools used are free or open source. "Free tier" limits for hosted services are UNVERIFIED unless stated. Compute: everything runs on a CPU-only laptop; no GPU is required for inference.

| Technology | What it is and how we use it | Why chosen for MindMate | Limitations | Alternatives and why not chosen |
|---|---|---|---|---|
| **Python 3.12 + FastAPI 0.162** | Async web framework with type-driven validation; serves all routes (`backend/app/main.py`) | Python is where the ML stack lives; FastAPI gives automatic OpenAPI docs, dependency injection used for auth and classifier injection, and Pydantic validation | Async benefits are limited because ONNX inference is CPU-bound | **Flask**: simpler, but no built-in validation or OpenAPI. **Django**: batteries included (ORM, admin) that we do not need, since Supabase provides the database and auth |
| **Pydantic v2** | Request and response models, settings from env vars | Validation at the trust boundary with clear 422 errors | Learning curve for validators | **Marshmallow**, **dataclasses + manual checks**: more code, weaker integration with FastAPI |
| **PyYAML decision tables** | `reasoning_rules.yaml`, `dialogue_acts.yaml`, `dialogue_rules.yaml`, `emotion_taxonomy.yaml` | Auditable, editable by non-programmers, versioned, testable | Rules must be validated at load (done) | **Hard-coded if-statements**: not auditable. **Learned policy (RL)**: needs data we do not have and cannot be explained |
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
| **MSW** | Mock API in development and tests | Same handlers in browser and tests; realistic network behaviour | Mocks can drift from the backend (happened before, now fixed for chat) | **json-server**: separate process. **Hand-written fetch stubs**: less realistic |
| **pytest, Vitest, Testing Library** | Tests (383 backend, 48 frontend at HEAD `6ecea69`) | Fast, standard tools | Coverage percentage not measured (UNVERIFIED) | **unittest**, **Jest**: Vitest integrates with Vite |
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
| 5 | Phase C | Reasoning engine on stored evidence (Beta-Binomial, Mann-Kendall, concerns with alternatives), ReasoningFrame, Roman Urdu validator rules | 2, 4 | developer |
| 6 | Frontend | Show strategy, possible feelings, insights with "that's not right", crisis help, real data on all screens | 4, 5 | developer |
| 7 | Evaluation | Ablation A0-A3, safety recall, validator red-team, conversation quality with a human rubric | 1-6 | developer + team |
| 8 | Deployment and write-up | Docker image, hosting, README from clean clone, thesis chapters | 7 | developer + team |
| Optional | RAG, distortion tagger, voice | only if time remains | 7 | |

**Cut line:** if time runs short, drop the optional row and keep 0-8.

---

# 8. Testing and Evaluation

## 8.1 Software testing (verified)

| Layer | What exists | Result |
|---|---|---|
| Unit tests (backend) | 32 test files, for example `test_normalizer` (9), `test_dialogue_acts` (15), `test_emotion_inference` (17), `test_opener` (10) | **383 passed** at HEAD `6ecea69` (270 on 2026-12-16) |
| API tests | `test_chat_api_contract` (8), `test_api_endpoints` (6), `test_cors` (4), `test_data_rights` (4); counts per file are from 2026-12-16 and were not re-counted | included above |
| Database tests | `test_migration_schema` (7, static), `test_rls_isolation` (4, ephemeral Postgres) | passed; one intermittent error observed on a full disk |
| Architecture test | `test_safety_no_llm_import` (2) | passed |
| Frontend | `ChatScreen.test.tsx`, `screens.test.tsx`, `handlers.test.ts`, `direction.test.tsx` | **48 passed** (6 test files) at HEAD `6ecea69`; 20 passed at `586d318` |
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
- The rules for safety order, strategy, dialogue acts, at most one question, and the mood guard work as specified (383 backend tests at HEAD `6ecea69`, 16/16 stub scenarios on 2026-12-16).

**Cannot claim yet:**
- any Roman Urdu performance;
- safety recall;
- conversation quality with a real LLM;
- user benefit;
- clinical validity;
- performance on real chat text;
- novelty beyond "not found in the sources we reviewed".

---

# 9. Viva and Cross-Questioning Preparation (summary)

The full bank, with questions graded from basic to expert and detailed reasoning in each answer, is in `MindMate_AI_Viva_Question_Bank.md`. The answers you must be fluent in:

1. Why five core emotions, and how 28 fine labels become 5 (max aggregation, section 3.1.3).
2. What temperature scaling does and why it is fitted on validation, not test (section 3.6).
3. Why the LLM cannot affect safety (AST test, order, fixed response; section 5.6).
4. Why Roman Urdu has no result yet and why its frozen test set is contaminated (section 3.2).
5. Why accuracy alone is misleading here (imbalance, macro-F1; section 8.2).
6. What is not finished, and why (memory tiers, crisis content, LLM provider, live Supabase test; section 2.4).

---

# 10. Final Defense Strategy

## 10.1 Two-minute introduction (script)

> "MindMate AI is a non-diagnostic wellbeing companion for English and Roman Urdu users. Most chatbots treat a guess about the user's emotion as a fact, let the language model improvise how to respond, and rely on that same model for safety. We designed MindMate the other way round. Every message passes through an independent safety layer first, which the language model cannot influence. A calibrated transformer then estimates the user's emotion. When confidence is low, MindMate asks instead of guessing. The response strategy and the type of reply come from versioned decision tables that a supervisor can read. The language model only writes the wording, and its output is checked against rules that forbid diagnosis, medication advice and invented causes. On a frozen English test set of 4,404 messages, our emotion component reaches 75.8% accuracy and a macro-F1 of 0.71, and calibration cut the calibration error from 0.13 to 0.02. It runs in about 19 milliseconds per message on a laptop CPU. The safety mechanism, the conversation layer and the database security, login and stored consent are implemented and tested with 383 automated backend tests and 48 frontend tests. Roman Urdu emotion, the human-written crisis content and long-term memory are the remaining work."

## 10.2 End-to-end workflow explanation (for the panel)
Walk through diagram D2 (`MindMate_AI_Architecture_Diagrams.md`), using one English example such as "I am furious that they lied to me again." Measured locally: emotion `anger` with confidence 0.851, strategy `reflect`, dialogue act `discuss`. Then explain what the LLM receives, and what happens if it replies with a diagnosis (validator replaces it) or a mood question (regenerate once, then neutral template).

## 10.3 Demonstration sequence
1. Start backend and frontend (`uvicorn app.main:app` in `mindmate/backend`, `npm run dev` in `mindmate/frontend`).
2. Show the opener on an empty chat; point out that it is not a mood question.
3. Send a joyful English message, then an angry one; show the detected emotion in the API response (`/docs` on FastAPI shows the JSON) and explain the strategy.
4. Send "Everyone always ignores me" and show `challenge_gently`; send a similar line again to show the cooldown.
5. Show a Roman Urdu message giving `clarify` and explain why (no model yet), honestly.
6. Open `docs/eval_reports/emotion_en.md` and the confusion matrix.
7. Run `pytest -q` live (about 40 seconds) to show 383 passing tests (about 36 seconds in the last run), including the safety-independence test.
8. **Risk:** if no LLM provider answers, replies will be templates. Prepare for this: either complete the live Cloudflare check before the viva (roadmap step 1), or present the template behaviour as the designed safe degradation, which it is.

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

## 10.6 Difficult objections and responses

- **"This is just a chatbot with an API key."** Point to the orchestrator: the LLM is step 9 of 11. Safety, emotion, strategy and dialogue acts are decided by our own modules before it is called, and its output is validated after. With no LLM at all, the pipeline still returns safe replies.
- **"You did not train any model, so where is the ML contribution?"** The contribution is the selection, verification, calibration and evaluation of a model for this task, together with the architecture that uses its uncertainty. Training was ruled out by constraints (CPU-only, storage), and the pre-trained model is pinned by revision and checksum.
- **"Why should we trust 75.8%?"** Explain the frozen, hash-verified test set, the interval, macro-F1, and the stated limitations (filtered test set, possible leakage UNVERIFIED).
- **"Isn't detecting emotions risky for vulnerable users?"** It is used only to choose how to respond, it is never shown as a label of the person, low confidence leads to a question, and safety does not depend on it.
- **"What happens if the model is wrong?"** At low confidence it asks; at higher confidence the reply is hedged and correctable; nuances are labelled unconfirmed; insights can be dismissed.

## 10.7 Questions likely from our actual implementation
- Why does the model get raw text but safety gets normalised text?
- Why is the clarify threshold 0.55, and how will you choose it properly?
- Why is `disgust` mapped to nothing?
- Why can a stub-based test show 16/16 when real replies all failed?
- How do you stop users injecting instructions through history?
- Why is `/v1/chat` unauthenticated, and what is the risk?

Answers to each are in the question bank.