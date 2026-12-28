# MindMate AI: Implementation Roadmap

Companion to `MindMate_AI_Master_Technical_Documentation.md` (sections 2 and 7). Status at commit `6ecea69` (Phase B done except memory tiers): fresh runs give backend 383 passed and frontend 48 passed (ruff and ESLint not re-run, UNVERIFIED). Earlier baseline: commit `586d318`, 2026-12-16 (backend 270 passed, ruff clean; frontend 20 passed). Estimated completion: **about 62%** (weighted estimate, 61.5 out of 100; master document section 2.5).

Rules for every task: one task per run; record the raw output of `pytest`, `ruff`, `vitest`, `eslint`; the owner verifies before the next task; nothing is reported as a result unless it came from a run.

---

## Done (verified)

| Area | Evidence |
|---|---|
| Datasets, frozen test sets | `ml/data/processed/stats.json`; hashes re-verified |
| Rule modules | normaliser, language ID, strategy table, nuances, validator, with tests |
| Conversational intelligence (Phase A) | `.kiro/specs/conversation-intelligence/` tasks 1-8 complete |
| English emotion (Phase 1 steps 1-3) | `.kiro/specs/emotion-pretrained/` tasks 1-3; `docs/eval_reports/emotion_en.md` |
| Database schema with RLS | `supabase/migrations/...sql`, live and static tests; now used by the app through `PostgresRepository` |
| Phase B: login, persistence, consent, rate limit, data rights (memory tiers not built) | commits `85cff6c`, `acde7a0`, `e43a2c4`, `1d94318`, `7050cb6`, `6ecea69`; decisions `0004` and `0005`; backend 383 and frontend 48 tests passing |
| CI configuration | `.github/workflows/ci.yml` |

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
- **Database changes:** a new migration for `evidence_items` and memory status fields, with RLS on each.
- **Live check:** no run against a live Supabase project is recorded (UNVERIFIED).
- **Acceptance still open:** a cross-user isolation test through the app against a live project.

## Step 5. Phase C: psychological reasoning on stored evidence

- **Modules** in `backend/app/reasoning/`:
  - `evidence.py`: topics from YAML, writing `evidence_items`;
  - `patterns.py`: Beta-Binomial recurrence with one observation per topic-day, Monte Carlo with a fixed seed, and the prior and `pi_0` from config;
  - `trend.py`: Mann-Kendall with tie correction and Sen's slope, at least 7 daily values, and a label only if p < 0.05;
  - `concern.py`: a Dirichlet model over a reviewed concern ontology, with an ambiguity flag when credible intervals overlap;
  - `frame.py`: a ReasoningFrame with observations, possible feelings, the pattern question, evidence ids, alternatives and allowed claims.
- **Orchestrator:** reads evidence and confirmed memory on the server. The prompt receives only the frame, never raw scores.
- **Validator:** Roman Urdu patterns (human-authored), `re.DOTALL`, and a grounding check: concern terms must be in the allowed claims, and reflect replies must end with a question and include an alternative.
- **Acceptance:** unit tests against hand-computed values (Mann-Kendall for 4,3,3,2,2,3,2 gives S = -11, Var = 37, Z = -1.64); synthetic histories with injected patterns, reporting recall and false-insight rate against n; a multi-turn integration test.
- **Human work:** review the concern ontology and its alternative explanations.

## Step 6. Frontend completion

- **Other screens:** align them with the real API (mood, memory, export download, delete with confirmation).
- **Chat:** show the strategy (optional), possible feelings labelled "unconfirmed", insight questions with their evidence and a "that's not right" button (posts `dismissed_insights`), and crisis help when `is_crisis` is true.
- **Wiring:** persist consent through the API, send the auth header, and stop sending history once the server stores it.
- **Acceptance:** Vitest tests, a contract test against the backend OpenAPI schema, a manual accessibility checklist, and a check at 360 px width in a real browser.

## Step 7. Evaluation and ablation

- **Language ID:** accuracy and confusion on a labelled code-mixed sample.
- **Emotion:** both languages, including the independent Roman Urdu set.
- **Other components:**
  - gate curves per language;
  - safety recall;
  - a validator red-team with about 200 adversarial prompts in two languages;
  - synthetic pattern and trend simulations;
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
  S2 --> S5["5 Phase C reasoning"]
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
| now (Phase B done except memory tiers; 61.5 in master document 2.5) | about 62% |
| 1 and 2 | about 58% |
| 3 | about 61% |
| 4 (done, except memory tiers) | already included in "now"; the other rows below were projected from the earlier 52% base and are not recomputed (UNVERIFIED) |
| 5 and 6 | about 85% |
| 7 and 8 | about 95-100% |

Rows that changed in the weighted table (master document section 2.5, weights unchanged, estimate not measurement): Database schema and RLS 90% to 95% (3.8), Mood, memory, consent, export APIs 70% to 90% (3.6), Frontend 55% to 75% (6.0), Login, persistence, memory tiers 5% to 65% (7.8). Total 51.7 to 61.5.
