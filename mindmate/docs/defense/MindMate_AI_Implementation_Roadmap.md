# MindMate AI: Implementation Roadmap

Companion to `MindMate_AI_Master_Technical_Documentation.md` (sections 2 and 7). Status at commit `ec26418`, the frontend final checkpoint (Phase B done except memory tiers; Phase C done for the core path, with its content pending human review; the frontend "Sukoon" done): the checkpoint records backend 749 passed, 0 skipped, and frontend 435 passed (44 files); ESLint, `tsc -b` and backend ruff on `app` and `tests` are clean and `npm audit` reports 0 (`docs/eval_reports/frontend_traceability.md`; this documentation update re-ran no tests). Earlier baselines: commit `4a64397` (backend 731, frontend 48), commit `6ecea69` (backend 383, frontend 48) and commit `586d318`, 2026-12-16 (backend 270, frontend 20). Estimated completion: **about 72%** (weighted estimate, 72.4 out of 100; master document section 2.5; it was 69.9 after Phase C and 61.5 after Phase B).

Rules for every task: one task per run; record the raw output of `pytest`, `ruff`, `vitest`, `eslint`; the owner verifies before the next task; nothing is reported as a result unless it came from a run.

---

## Done (verified)

| Area | Evidence |
|---|---|
| Datasets, frozen test sets | `ml/data/processed/stats.json`; hashes re-verified |
| Rule modules | normaliser, language ID, strategy table, nuances, validator, with tests |
| Conversational intelligence (Phase A) | `.kiro/specs/conversation-intelligence/` tasks 1-8 complete |
| English emotion (Phase 1 steps 1-3) | `.kiro/specs/emotion-pretrained/` tasks 1-3; `docs/eval_reports/emotion_en.md` |
| Database schema with RLS | `supabase/migrations/...sql` (3 migrations, 11 tables with RLS since Phase C), tests on an ephemeral Postgres and static tests; used by the app through `PostgresRepository`; live Supabase run UNVERIFIED |
| Phase B: login, persistence, consent, rate limit, data rights (memory tiers not built) | commits `85cff6c`, `acde7a0`, `e43a2c4`, `1d94318`, `7050cb6`, `6ecea69`; decisions `0004` and `0005`; at `6ecea69` backend 383 and frontend 48 tests passing (the frontend later moved to 435 tests, row below) |
| Phase C: reasoning on stored evidence, core path (content pending human review, real-user performance unmeasured) | 18 commits `9363821` to `4a64397` (14 code, evaluation and test commits and 4 spec and documentation commits, listed in Step 5), decision `0006`, spec `.kiro/specs/phase-c-reasoning-engine/`; at `4a64397` backend 731 passed, 0 skipped and frontend 48 passed; `docs/eval_reports/synthetic_patterns.md` and `docs/eval_reports/phase_c_traceability.md` |
| Frontend "Sukoon": Login, Consent, Talk, Check-in, Patterns, Trends, What I remember, Settings, Help now (Step 6) | 32 commits `e67d004` to `ec26418` (`git log --oneline 30ee466..HEAD`), decision `0007`, spec `.kiro/specs/frontend-experience/`; 435 frontend tests, 88-capture screenshot matrix, OpenAPI contract check; crisis replies carry real `crisis_resources` rows (`f994574`), public `GET /v1/crisis-resources`; `docs/eval_reports/frontend_traceability.md` lists the gaps |
| CI configuration | `.github/workflows/ci.yml` |

---

## Still open at a glance (status at `ec26418`)

| Step | What is still open | Who |
|---|---|---|
| 1 LLM provider | live Cloudflare check (no credentials configured yet) and its record in decision `0003` | owner, then developer |
| 2 Emotion model | Roman Urdu conversion notebook in Colab, wiring and evaluation; clarify threshold per language on validation data | owner (Colab), developer |
| 3 Safety content | human-written crisis phrases, verified helplines and a crisis test set; then a recall evaluation (the delivery path to the user is built and tested, but the table and lexicon are empty) | team and supervisor, then developer |
| 4 Memory tiers | tier B and C records with status fields; a live Supabase run | developer, owner |
| 5 Phase C follow-ups | human review of the reasoning content, approval of the policy values, validation on real users, 27 deferred property-test entries | owner, supervisor, team |
| 6 Frontend | human review of the 247 Roman Urdu UI keys; a run by a person against a live backend and Supabase; the criteria the traceability report lists as not met (crisis loader with 60-second cache, stale fallback and 503 answer; gzip budget measurement; `tsconfig.test.json`) and the criteria with no test; initial JS 471,317 B (about 157 kB gzip) against a 130 kB target | developer, owner, human reviewer |
| 7 Evaluation | Roman Urdu emotion, language ID, gate curves, safety recall, validator red-team, trend simulation, conversation quality, ablation A0 to A3 | developer, team |
| 8 Deployment and write-up | Dockerfile, hosting, README from a clean clone, thesis chapters | developer, team |

---

## Step 0. Environment (owner, before anything else)

- **Problem:** drive C: was found with 0.00 GB free on 2026-12-16 (1.33 GB later the same day). npm and some Python tools write caches there, so frontend checks failed with `ENOSPC` and one test run failed intermittently.
- **How:** clear the npm cache (`npm cache clean --force`, about 3.5 GB) and the pip cache (`pip cache purge`, about 1.5 GB), or move other files off C:. Both caches re-download when needed. Aim for at least 10 GB free.
- **Acceptance:** `npx vitest run` and `npx eslint .` run in `mindmate/frontend`; the backend suite passes twice in a row.

## Step 1. LLM provider

- **Problem:** the OpenRouter free models returned HTTP 429 and 404 (2026-12-15, and again in a 2026-12 probe in decision 0003). Done in code (commit `d6db965`, decision `0003`): Cloudflare Workers AI first, OpenRouter free chain second, templates last. Not done: the live Cloudflare check (no credentials configured), so live replies are UNVERIFIED and replies are templates until it runs.
- **How:** (a) the owner adds `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` to `backend/.env`; (b) make one deliberate test call; (c) record the result in `docs/decisions/0003-free-llm-providers.md`. No code change is expected; `get_gateway` builds the chain from whichever credentials are set.
- **Test:** one deliberate real call with a fixed test sentence, then `python tools/dialogue_scenarios.py --real` (uses free quota).
- **Acceptance:** real replies (not templates) in most scenarios; failures listed and inspected.
- **Risks and alternatives:** free models change often; a paid model costs money and needs owner approval; template-only mode is the safe degradation.

## Step 2. Emotion model completion (Phase 1 steps 4-6)

**4. Roman Urdu conversion notebook.**
- Read `modeling_emotion.py` and `config.json` of `Inferencelab/roman-urdu-emotion-xlmr-v2` at revision `6edee71a6596b8e65de1eecca936c2b6da9675b1` first; summarise the custom head.
- Notebook `ml/notebooks/roman_urdu_onnx_export.ipynb` for Colab: pinned installs; load with `trust_remote_code=True` at the pinned revision; export logits-only ONNX (opset 17, dynamic batch and sequence); dynamic int8 quantisation; parity check on 200 validation rows (argmax agreement, max logit difference); record the file size; zip `model_int8.onnx`, `tokenizer.json`, `config.json`, `SHA256SUMS.txt`.
- **Owner runs it** and places the files in `mindmate/ml/export/roman_ur/`.
- **Acceptance:** parity agreement reported; sizes and hashes recorded.

**5. Roman Urdu wiring and evaluation.**
- Add the Roman Urdu adapter to `backend/app/emotion/classifier.py` (softmax over 7 labels; map `happy` to joy, `sad` to sadness, `fear` to fear_anxiety, `anger` to anger, `none` to neutral; the owner decides `disgust` and `surprise`); fit temperature on the Roman Urdu validation split; extend `ml/eval/emotion_eval.py`; write `docs/eval_reports/emotion_roman_ur.md`, labelled in-distribution.
- **Human prerequisite:** an independent hand-written Roman Urdu test set (at least about 150 messages, two annotators, kept out of the public repo) for a generalisation estimate.
- **Acceptance:** report with n and intervals; real-inference test; full suite green.

**6. Clarify threshold per language.**
- On each language's **validation** split compute coverage `c(t) = P(max p >= t)` and selective accuracy `a(t) = P(correct | max p >= t)`; choose the smallest t whose lower 95% Wilson bound on `a(t)` reaches the target agreed with the supervisor (placeholder 0.70); allow per-language thresholds in `config/thresholds.yaml` and `reasoning/engine.py`; also feed language-ID confidence into the gate.
- **Acceptance:** chosen values recorded with curves in the eval reports; tests for per-language thresholds.

## Step 3. Safety content (team and supervisor, then developer)

- **Human work:** a crisis phrase list (English and Roman Urdu) in `backend/lexicons/crisis_lexicon.json` with the shape `{"version", "entries": [{"phrase", "language", "severity"}]}`; verified helplines for `crisis_resources`; a frozen crisis test set (not in the public repo); the miss-versus-false-alarm cost ratio.
- **Developer work:** normalise lexicon phrases with `normalize()` and match on word boundaries per language; load helplines and pass them to `build_fixed_response`; add `GET /v1/crisis-resources`; a threshold `C_fp / (C_fp + C_fn)` from config; rolling-window escalation (for example two elevated turns in the last five); `ml/eval/safety_eval.py` reporting recall with a Wilson interval, false-positive rate and misses by category.
- **Acceptance:** an end-to-end test with a fixture lexicon (in tests only); a recall report on the human set.
- **Risk:** keyword lists miss paraphrases; an ML crisis classifier would need labelled data, which only humans can provide.

## Step 4. Phase B: login, persistence, consent, memory (DONE except memory tiers)

**Done (verified in code and by tests; decisions `docs/decisions/0004-auth-and-persistence.md` and `0005-frontend-security-deps.md`):**
- **Auth** (commit `85cff6c`): `backend/app/auth/jwt.py` verifies Supabase access tokens against the project JWKS, ES256 and RS256 only (HS256 rejected), and `get_current_user_id` returns the user id.
- **Repository** (commit `acde7a0`): `PostgresRepository` runs `SET LOCAL ROLE authenticated` and sets `request.jwt.claim.sub`, so RLS applies; the service-role key stays on the server.
- **Persistence and consent gate** (commit `e43a2c4`): conversations, messages and `analyses` with provenance are stored; `/v1/chat` returns 403 `consent_required` without stored consent.
- **Abuse control** (commit `e43a2c4`): per-user rate limit on `/v1/chat`, `CHAT_RATE_LIMIT_PER_MINUTE`, default 20.
- **Data rights** (commit `1d94318`): full export and `DELETE /v1/account` through the Supabase Admin API.
- **Frontend** (commit `7050cb6`): Supabase login, stored consent, screens on the real API.
- **Frontend security fix** (commit `6ecea69`): dev-server and audit findings patched, decision `0005`.

**Not done:**
- **Memory tiers:** no tier code exists in `backend/app`; memory is a flat `memory_items` list. Still to build: long-term user-confirmed facts and pattern records with evidence, timestamps and a status of hypothesis, user_confirmed or user_rejected.
- **Database changes:** `evidence_items` and `insight_corrections` were added in Phase C (migration `20270101000000_phase_c_reasoning.sql`, RLS on both). Still to add: memory status fields for tiers B and C (such as `hypothesis` and `user_confirmed`), with RLS.
- **Live check:** no run against a live Supabase project is recorded (UNVERIFIED).
- **Acceptance still open:** a cross-user isolation test through the app against a live project.

## Step 5. Phase C: psychological reasoning on stored evidence (DONE for the core path)

**Done (verified in code and by tests; decision `docs/decisions/0006-phase-c-reasoning-engine.md`; spec `.kiro/specs/phase-c-reasoning-engine/`):**
- **Commits** (Phase C only, from `git log --oneline 9363821^..HEAD`): `9363821` foundations (policy, statistics, evidence tables, repository, validator DOTALL, decision 0006); `dddbce9` evidence, recurrence insights, Mann-Kendall trend, concern ranking, decision table 0.2.0; `028e9a5` Postgres evidence, corrections and trace under RLS; `353ad29` ReasoningFrame, RLS tests, synthetic generator; `75108c8` frame-driven prompt (`persona-0.3.0`), grounding check, evaluation runner; `e2cd791` Phase C branch in `respond`; `ebcc09c` fixes after review (no legacy detector with evidence, clarify only when the message touches a concern, no closing question when the act forbids one); `b4383da` first synthetic evaluation (task 10.4); `b16b119` message-level recurrence and Bonferroni-style correction (`pattern-policy-0.2.0`); `922225a` four-combination ablation (task 10.5); `7e443cd` chat route loads and stores evidence and the trace; `eb32844` insights list and correction endpoints; `4a7cb9e` Mann-Kendall `trend` on `/v1/mood/trends`; `4a64397` AST import scan and review marker on `emotion_taxonomy.yaml`. Spec, record and checkpoint commits: `b8c7794`, `3ff1653`, `779a310`, `f7dedbf`.
- **Modules** (the names in the code, not the planned ones) in `backend/app/reasoning/`:
  - `evidence.py`: topics from `config/pattern_topics.yaml`, one `EvidenceItem` per non-crisis message (no text);
  - `policy.py`: every threshold, loaded from `config/pattern_policy.yaml` (`pattern-policy-0.2.0`, all placeholders);
  - `insights.py`: Beta-Binomial recurrence counted per message, two priors, Monte Carlo with a fixed seed, spread gates and a Bonferroni-style corrected threshold;
  - `concerns.py`: a Dirichlet model over a closed ontology (`config/concerns.yaml`, `config/alternatives.yaml`), with an ambiguity flag when credible intervals overlap;
  - `engine.py`: the decision table, `reasoning-rules-0.2.0`;
  - `frame.py`: the ReasoningFrame and the reasoning trace.
  - Elsewhere: `classify_trend` in `backend/app/longitudinal/trend.py` (Mann-Kendall with tie correction and Sen's slope, at least 7 daily values, a label only if p < 0.05) and the statistics in `longitudinal/stats.py`; `validator/grounding.py` and `validator/roman_ur_patterns.py`; `api/insights.py` and `api/stored_history.py`; `ml/eval/synthetic_history.py` and `ml/eval/synthetic_eval.py`.
- **Orchestrator and route:** the chat route loads the stored evidence, corrections and mood points and passes them to `respond`; the prompt receives only the frame, never raw scores; at most two LLM calls per message; the route stores the trace and one evidence item per non-crisis message.
- **Validator:** `re.DOTALL`, the grounding check (concern terms must be in the allowed claims, a required question must be present, a pattern question must come with an alternative), one stricter regeneration, then the template. The Roman Urdu pattern lists are empty and wait for a human.
- **Acceptance results:** the hand-computed values reproduce (Mann-Kendall for 4,3,3,2,2,3,2 gives S = -11, Var = 37, Z = -1.64, p about 0.10); migration, RLS, route, API and orchestrator tests pass (backend 731 at `4a64397`). The synthetic evaluation (50 injected and 50 control users per language, seed 20260101, policy 0.2.0) gives recall 50/50 in both languages and 4/50 control users with a false insight in both languages with the shipped settings, against 48/50 (`en`) and 50/50 (`roman_ur`) with day counting and no correction. This is synthetic data only; real-user performance is unmeasured (master document section 8.10).

**Not done (human work and open decisions):**
- **Human review** of the content drafts, each marked `PENDING HUMAN REVIEW` until a reviewer is recorded: topic cues (`config/pattern_topics.yaml`), the concern ontology and its alternative explanations (`config/concerns.yaml`, `config/alternatives.yaml`, English and Roman Urdu), the Roman Urdu validator patterns (`config/validator_roman_ur.yaml`, empty, to be written), and the Roman Urdu marker words in `config/emotion_taxonomy.yaml`.
- **Owner and supervisor decisions** (decision `0006`): `pi_0` and the other policy values (all placeholders), `min_non_topic_days`, timezone handling, and whether to keep the message-level, Bonferroni-style setting.
- **Validation on real users**, including whether message-level posteriors are overconfident when messages on one day share a mood.
- **27 property-test entries** (26 optional sub-tasks) were deferred by the owner; `hypothesis` is not installed.
- **A Roman Urdu emotion model** (Step 2): until it exists, Roman Urdu messages have no emotion distribution and no Roman Urdu pattern insight can appear.
- **Frontend** for insights, "that's not right" and the trend label (Step 6).

## Step 6. Frontend completion (DONE, with listed gaps)

- **Done (spec "Sukoon", 36 tasks, commits `e67d004` to `ec26418`, decision `0007`):** tokens, Dawn and Dusk themes, self-hosted fonts (Literata and Atkinson Hyperlegible Next); shell with skip link, "Help now" everywhere, bottom bar and rail; Login, layered Consent, Talk (insight cards, "Why this reply?", crisis container), Check-in, Patterns, Trends, What I remember, Settings, Help now; `en` and `roman_ur` with a parity test and a denylist guardrail; code splitting (entry 722,492 B to 60,496 B); per-screen accessibility tests; mocks checked against an OpenAPI snapshot; an 88-capture screenshot harness. Safety fix: crisis replies carry active `crisis_resources` rows (`f994574`), a public `GET /v1/crisis-resources` exists, and the frontend crisis container shows only backend text and real resources (`793cc14`).
- **Found by the harness, not by unit tests:** `MotionProvider` was not mounted, so assistant replies, insight cards and crisis cards were invisible (fixed in `312c83d`).
- **Open (from `docs/eval_reports/frontend_traceability.md`):** criteria with no test; criteria the code does not meet (the crisis loader with a 60-second cache, stale fallback and 503 answer, requirements 12.5 to 12.8; gzip budget and manifest, 30.4 and 30.8; `tsconfig.test.json`, 31.2); two tests that contradict a criterion (9.5, 25.7); the Roman Urdu UI text awaits a human reviewer; no live-backend run by a person (`docs/frontend_manual_check.md` is the checklist).
- **Original plan, kept for the record:**

- **Other screens:** align them with the real API (mood, memory, export download, delete with confirmation).
- **Chat:** show the strategy (optional), possible feelings labelled "unconfirmed", insight questions with their evidence and a "that's not right" button, and crisis help when `is_crisis` is true. The backend side exists since Phase C: the button should call `POST /v1/insights/{key}/correction`, which stores the correction on the server (the chat client still sends an empty `dismissed_insights` list); an insights screen can list `GET /v1/insights` with the user's own words as evidence; the mood dashboard can show the Mann-Kendall `trend` label that `GET /v1/mood/trends` already returns. Label the ends of the 1 to 5 mood scale first (decision `0006`, item 5).
- **Wiring:** persist consent through the API, send the auth header, and stop sending history once the server stores it.
- **Acceptance:** Vitest tests, a contract test against the backend OpenAPI schema, a manual accessibility checklist, and a check at 360 px width in a real browser.

## Step 7. Evaluation and ablation

- **Language ID:** accuracy and confusion on a labelled code-mixed sample.
- **Emotion:** both languages, including the independent Roman Urdu set.
- **Other components:**
  - gate curves per language;
  - safety recall;
  - a validator red-team with about 200 adversarial prompts in two languages;
  - synthetic pattern evaluation (done in Phase C, `docs/eval_reports/synthetic_patterns.md`) and a synthetic trend simulation (not done);
  - conversation quality: automatic metrics plus a human rubric on 30-50 prompts.
- **Ablation:** A0 plain LLM, A1 with safety, A2 with emotion and the gate, A3 the full pipeline.
- **Tooling:** one command runs all suites and writes `docs/eval_reports/`.
- **Acceptance:** every reported number comes from a recorded run, per language, with intervals.

## Step 8. Deployment and write-up

- **Deployment:** a CPU-only Dockerfile for the API that runs `fetch_models.py` at build time, with environment-variable configuration and a health check.
- **CI:** run the RLS and dataset-hash tests, adding a test extra with `pgserver` and `psycopg`.
- **Documentation:**
  - a README that works from a clean clone, with the out-of-date Urdu-script line fixed;
  - an updated proposal;
  - remove the superseded spec.
- **Thesis chapters:** introduction, literature review, requirements and methodology, design and implementation, evaluation.
- **Acceptance:** a fresh-clone run works and the docs match the code.

## Optional (only after Step 7)

- RAG over reviewed content with pgvector, filtered by language, measured with Precision@k per language.
- A rules-only cognitive-distortion tagger.
- A human-authored vocabulary of 100+ feelings; the user's choice is stored as confirmed memory.
- Voice input (Roman Urdu speech-to-text accuracy is limited and must be measured).

---

## Dependencies at a glance

```mermaid
flowchart LR
  S0["0 Free disk"] --> S1["1 LLM provider"]
  S0 --> S2["2 Emotion RU + threshold"]
  H1["Human: crisis content"] --> S3["3 Safety wiring + recall"]
  S0 --> S4["4 Phase B auth + persistence"]
  S2 --> S5["5 Phase C reasoning (done, core path)"]
  S4 --> S5
  S4 --> S6["6 Frontend"]
  S5 --> S6
  S1 --> S7["7 Evaluation"]
  S3 --> S7
  S6 --> S7
  S7 --> S8["8 Deploy + thesis"]
```

## Expected completion after each step (estimate)

| After step | Estimated total |
|---|---|
| now (Phase B done except memory tiers, Phase C done for the core path, frontend done with listed gaps; 72.4 in master document 2.5) | about 72% |
| 1 and 2 | about 58% |
| 3 | about 61% |
| 4 (done, except memory tiers) and 5 (done, core path) | already included in "now"; the other rows were projected from the earlier 52% base before Phases B and C and are not recomputed (UNVERIFIED), so some sit below "now" and none is a forecast from today's total |
| 5 and 6 (both now done) | included in "now"; the old projection of about 85% is not a forecast from today's total (UNVERIFIED) |
| 7 and 8 | about 95-100% |

Rows that changed in the weighted table (master document section 2.5, weights unchanged, estimate not measurement). Phase B (total 51.7 to 61.5): Database schema and RLS 90% to 95% (3.8), Mood, memory, consent, export APIs 70% to 90% (3.6), Frontend 55% to 75% (6.0), Login, persistence, memory tiers 5% to 65% (7.8). Phase C (total 61.5 to 69.9): Reasoning engine on stored history 15% to 85% (1.5 to 8.5), Evaluation and ablation 25% to 40% (2.0 to 3.2), Mood, memory, consent, export APIs 90% to 95% (3.6 to 3.8). Frontend update (total 69.9 to 72.4): Frontend 75% to 90% (6.0 to 7.2), Safety layer 50% to 60% (4.0 to 4.8), Deployment 10% to 15% (0.4 to 0.6), Documentation 80% to 90% (2.4 to 2.7); the sum is 5.0 + 7.2 + 9.0 + 3.8 + 2.7 + 2.8 + 3.8 + 7.2 + 4.8 + 6.0 + 3.2 + 8.5 + 0.6 + 7.8 = 72.4, with the same weights and the justification per row in master document section 2.5.
