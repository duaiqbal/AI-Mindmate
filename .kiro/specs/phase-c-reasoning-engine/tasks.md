# Implementation Plan: Phase C (Reasoning Engine S2 to S5)

## Overview

Build the evidence store, recurrence posterior, Mann-Kendall trend, concern ranking, extended decision table, ReasoningFrame, validator grounding, reasoning trace, insight API and synthetic evaluation, in that order: math first, then storage, then reasoning modules, then integration. Read `requirements.md` and `design.md` in this folder first. Work from `D:\MindMate FYP Project\mindmate\backend`. Python is `.\.venv\Scripts\python.exe`.

Environment for every shell command (drive C: is full, write nothing there):

```powershell
$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'
.\.venv\Scripts\python.exe -m pytest <test files> -q --basetemp=D:\mm-dev\pytest-tmp
.\.venv\Scripts\python.exe -m ruff check --no-cache .
```

Rules for all tasks: no dev servers, no network, no real LLM calls (`conftest.py` blanks the keys), ruff must stay clean, do not commit (the orchestrator commits), no new dependency without a one-line reason and a pinned version. Tests come first: write each task's tests before or with its code. Content files (topic cues, concerns, alternatives, Roman Urdu validator patterns) are human-reviewed: every draft starts with `PENDING HUMAN REVIEW`, and no crisis content, phone numbers, URLs or helpline names are added. Results in reports come only from real runs; mark anything unconfirmed as UNVERIFIED. Property tests use `hypothesis` with `max_examples=100` and a tag comment `# Feature: phase-c-reasoning-engine, Property N: <title>`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "3.1", "3.2", "4.1", "6.1", "7.1", "8.1"] },
    { "id": 2, "tasks": ["1.3", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "3.3", "4.2", "4.3", "5.1", "5.3", "6.2", "6.5", "7.2", "7.3", "8.3"] },
    { "id": 3, "tasks": ["3.4", "3.5", "5.2", "5.4", "6.3", "7.4", "10.1"] },
    { "id": 4, "tasks": ["6.4", "7.5", "7.6", "7.7", "8.2", "10.2"] },
    { "id": 5, "tasks": ["7.8", "8.4", "9.1", "10.3", "10.4", "5.5"] },
    { "id": 6, "tasks": ["10.5"] },
    { "id": 7, "tasks": ["9.2", "9.3", "9.4", "9.5", "9.6"] },
    { "id": 8, "tasks": ["9.7"] },
    { "id": 9, "tasks": ["11"] },
    { "id": 10, "tasks": ["12"] },
    { "id": 11, "tasks": ["13"] }
  ]
}
```

## Tasks

- [x] 1. Dependencies, decision record and pattern policy
  - [x] 1.1 Add `hypothesis` and write decision record 0005
    - Confirm the latest stable `hypothesis` 6.x version for Windows CPython 3.12 on PyPI (`pip index versions hypothesis`), add the exact pin to the `dev` extra in `backend/pyproject.toml` with the one-line reason "property-based tests for the statistics and validator", and install it into `mindmate/backend/.venv` only. If the pin cannot be confirmed, do not add it; use seeded `random` loops with at least 100 iterations in the property tasks and record that here.
    - Write `mindmate/docs/decisions/0006-phase-c-reasoning-engine.md` listing: stdlib-only statistics, UTC day boundary and its limitation, `min_non_topic_days` and `require_prior_robust` as design assumptions awaiting owner confirmation, placeholder policy values (pi_0 0.90, 3 topic-days, 14 days, Mann-Kendall n 7, alpha 0.05), the assumption that a higher mood value is better (to be checked against the frontend mood UI), and what is UNVERIFIED.
    - Verification: `pip show hypothesis`; full pytest baseline still passes; `ruff check --no-cache .`.
    - _Requirements: 14.5_

  - [x] 1.2 Pattern policy file and loader
    - Add `config/pattern_policy.yaml` (values and comments from design.md, version `pattern-policy-0.1.0`, every number marked placeholder) and `app/reasoning/policy.py` with a Pydantic `PatternPolicy` and `load_policy(path=None) -> PatternPolicy | None` that returns `None` on a missing or invalid file and logs the file name only.
    - Export `PatternPolicy` and `load_policy` from `app/reasoning/__init__.py` without breaking existing exports.
    - Tests (`tests/test_pattern_policy.py`): shipped file loads with the values in Requirement 3.3; each out-of-range value is rejected; missing file returns `None`.
    - Verification: `pytest tests/test_pattern_policy.py tests/test_reasoning.py`.
    - _Requirements: 3.1, 3.2, 3.3_

  - [ ]* 1.3 Write property test for policy validation
    - **Property 14: Policy loader rejects out-of-range values**
    - File `tests/test_prop_policy.py`.
    - **Validates: Requirements 3.1**

- [x] 2. Statistics module (math first)
  - [x] 2.1 Implement `app/longitudinal/stats.py`
    - Functions from design.md: `mann_kendall`, `sen_slope`, `beta_posterior`, `beta_mean`, `prob_greater`, `dirichlet_posterior`, `dirichlet_means`, `credible_interval`, `wilson_interval`. Standard library only (`random.Random(seed)`, `math.erf`, `statistics.median`). Handle all-ties (Var = 0 gives Z = 0, p = 1) and `n < 2`.
    - Verification: `pytest tests/test_stats_hand.py` (written in 2.2).
    - _Requirements: 4.1, 4.2, 4.3, 5.1, 5.2, 5.7, 6.5, 6.6_

  - [x] 2.2 Hand-computed unit tests
    - `tests/test_stats_hand.py`: `[4,3,3,2,2,3,2]` gives S = -11, Var = 37, Z = -1.64 (2 d.p.), p within 0.005 of 0.10; Beta(5,2) mean 0.714 from k=4,n=5,a=1; Beta(6,16) mean 0.273 from k=5,n=20,a=1; compute `prob_greater(Beta(5,2), Beta(6,16))` with seed 1 and 200000 samples and assert the computed value; if it is not about 0.99, record the plan's figure as UNVERIFIED in the test docstring and in decision record 0006, do not fit numbers. Also: all-ties series, constant series, `wilson_interval(0,10)`, `wilson_interval(10,10)`.
    - Verification: `pytest tests/test_stats_hand.py`.
    - _Requirements: 4.10, 5.3_

  - [ ]* 2.3 Write property test for Beta posterior
    - **Property 3: Beta posterior parameters and bounds**
    - File `tests/test_prop_beta.py`.
    - **Validates: Requirements 4.1, 4.2, 4.9**

  - [ ]* 2.4 Write property test for Pi
    - **Property 4: Pi is reproducible and bounded**
    - File `tests/test_prop_pi.py`; use 2000 samples and state the tolerance for the swap check.
    - **Validates: Requirements 4.3, 4.9**

  - [ ]* 2.5 Write property test for Mann-Kendall reference
    - **Property 6: Mann-Kendall matches a brute-force reference**
    - File `tests/test_prop_mk_reference.py`; the reference is written independently inside the test.
    - **Validates: Requirements 5.1, 5.2**

  - [ ]* 2.6 Write property test for Mann-Kendall symmetries
    - **Property 7: Mann-Kendall symmetries**
    - File `tests/test_prop_mk_symmetry.py`.
    - **Validates: Requirements 5.9, 5.10**

  - [ ]* 2.7 Write property test for Sen slope
    - **Property 9: Sen slope of an arithmetic progression**
    - File `tests/test_prop_sen.py`.
    - **Validates: Requirements 5.7**

  - [ ]* 2.8 Write property test for Dirichlet posterior
    - **Property 10: Dirichlet posterior is a valid distribution**
    - File `tests/test_prop_dirichlet.py`.
    - **Validates: Requirements 6.5, 6.6, 6.9**

- [x] 3. Evidence storage: migration and repositories
  - [x] 3.1 Migration `supabase/migrations/20270101000000_phase_c_reasoning.sql`
    - Add `analyses.reasoning_trace jsonb` (nullable), tables `evidence_items` and `insight_corrections` exactly as in design.md, RLS enabled, four policies each (`auth.uid() = user_id`), cascade from `auth.users`, `evidence_items.message_id` cascades from `messages`.
    - Tests (`tests/test_phase_c_migration.py`): parses with `sqlglot`, RLS enabled and four policies per new table, `reasoning_trace` nullable, no invented phone numbers; existing `test_migration_schema.py` still passes.
    - Verification: `pytest tests/test_phase_c_migration.py tests/test_migration_schema.py`.
    - _Requirements: 1.5, 1.6, 10.1, 11.7_

  - [x] 3.2 Repository protocol and in-memory implementation
    - In `app/db/repository.py` add `add_evidence`, `list_evidence`, `list_message_snippets`, `upsert_insight_correction`, `list_insight_corrections`, and an optional `reasoning_trace=None` keyword on `add_analysis`. Update `export_all` (new keys `evidence_items`, `insight_corrections`, `reasoning_trace` on analyses) and `delete_all` (new stores counted, deleted before messages).
    - Tests (`tests/test_repository_phase_c.py`): per-user isolation, evidence round trip, snippet lookup only for the owner's messages, export and delete include the new data, existing repository tests unchanged.
    - Verification: `pytest tests/test_repository_phase_c.py tests/test_data_rights.py tests/test_chat_persistence.py`.
    - _Requirements: 1.1, 1.7, 10.6, 11.4_

  - [x] 3.3 Postgres repository implementation
    - In `app/db/postgres.py` implement the same methods with parameterised SQL inside the RLS session; extend `_DELETE_ORDER` (new tables first), `export_all` and `_ANALYSIS_COLS` (`reasoning_trace`); `add_analysis` stores `Jsonb(reasoning_trace)`. Upsert uses `on conflict (user_id, insight_key) do update`.
    - Verification: `pytest tests/test_postgres_repository.py tests/test_data_rights_db.py` (skipped tests must be reported, not hidden).
    - _Requirements: 1.1, 1.5, 1.7, 10.6, 11.4_

  - [x] 3.4 RLS and cascade integration tests
    - `tests/test_rls_phase_c.py` with the `pg_dsn` and `make_user` fixtures: user B cannot select, update or delete user A's evidence items or corrections; deleting a message removes its evidence item; `delete_all` removes new-table rows and returns the correct count; `reasoning_trace` round-trips through `add_analysis` and `export_all`.
    - Verification: `pytest tests/test_rls_phase_c.py`.
    - _Requirements: 1.5, 1.6, 1.7, 11.7, 11.8_

  - [ ]* 3.5 Write property test for idempotent corrections
    - **Property 24: Corrections are idempotent**
    - File `tests/test_prop_corrections.py`; run against the in-memory repository and, when `pg_dsn` is available, the Postgres repository with fewer examples.
    - **Validates: Requirements 11.4**

- [x] 4. Evidence extraction (S2)
  - [x] 4.1 Topic cues loader and evidence builder
    - Add the `PENDING HUMAN REVIEW` header and `reviewed_by: ""` to `config/pattern_topics.yaml` (keep markers, bump version to `pattern-topics-0.2.0` only if markers change; the old detector keeps working). Create `app/reasoning/evidence.py` with `TopicCues` (validated loader returning an empty set on failure), `extract_topics`, `EvidenceItem`, `build_evidence(text, language, emotion_probs, day, ...)`, `topic_days`, `emotion_days`. The evidence item never stores the text.
    - Tests (`tests/test_evidence.py`): topics per language, substring is not a match, sorted output, no-model gives null distribution, low-confidence day is not an Emotion_Day, missing cue file gives no topics, `test_patterns.py` still passes.
    - Verification: `pytest tests/test_evidence.py tests/test_patterns.py`.
    - _Requirements: 1.1, 1.2, 1.4, 2.1, 2.2, 2.3, 2.4_

  - [ ]* 4.2 Write property test for topic extraction
    - **Property 1: Topic extraction is deterministic, sorted and word-bounded**
    - File `tests/test_prop_topics.py`.
    - **Validates: Requirements 1.8, 2.4**

  - [ ]* 4.3 Write property test for no stored text (evidence)
    - **Property 2: Stored derived data never contains message text** (evidence half; the trace half is added in 9.4)
    - File `tests/test_prop_no_text_evidence.py`.
    - **Validates: Requirements 1.2**

- [x] 5. Recurrence insights and mood trend (S3)
  - [x] 5.1 Implement `app/reasoning/insights.py`
    - `detect_pattern_insights(items, *, policy, thresholds, rejected_keys, topics) -> list[PatternInsight]` following design.md (topic-days, non-topic days, both priors, policy gate, difficult emotions only, at most 2 insights, hedged question via a helper shared with `longitudinal/patterns.py`, up to 5 evidence ids). Returns `[]` when `policy is None`. Include both Pi values and counts on each insight.
    - Tests (`tests/test_insights.py`): a history that meets every threshold surfaces; each single threshold missed (3 topic-days, 14-day span, non-topic days, pi_0, Jeffreys) blocks it; rejected key never returned; question is hedged and states no cause; two topic-days never surface.
    - Verification: `pytest tests/test_insights.py tests/test_chat_insights.py`.
    - _Requirements: 4.4, 4.5, 4.6, 4.7, 4.8_

  - [ ]* 5.2 Write property test for the pattern gate
    - **Property 5: Pattern gate matches the reference rule**
    - File `tests/test_prop_gate.py`; the reference rule is written independently inside the test; use 2000 Monte Carlo samples.
    - **Validates: Requirements 4.5, 4.6, 4.7, 4.8**

  - [x] 5.3 Implement `classify_trend` in `app/longitudinal/trend.py`
    - `TrendResult(label, n, s, z, p, sen_slope)` and `classify_trend(points, policy)`; keep `compute_trend` unchanged; EWMA, if present, is not used. `policy is None` gives `not_enough_evidence`.
    - Tests (`tests/test_trend_classify.py`): the `[4,3,3,2,2,3,2]` series gives `not_enough_evidence` with p about 0.10; a strictly rising 8-day series gives `rising`; 6 values give `not_enough_evidence`; constant series gives `not_enough_evidence`; existing trend tests still pass.
    - Verification: `pytest tests/test_trend_classify.py tests/test_api_endpoints.py`.
    - _Requirements: 5.4, 5.5, 5.6, 5.7, 5.8_

  - [ ]* 5.4 Write property test for trend label
    - **Property 8: Trend label follows the policy**
    - File `tests/test_prop_trend_label.py`.
    - **Validates: Requirements 5.4, 5.5, 5.6**

  - [x] 5.5 Message-level comparison and multiplicity correction
    - Why: the task 10.4 report (`docs/eval_reports/synthetic_patterns.md`, `pattern-policy-0.1.0`) shows recall 100/100 in both languages, but false insights for 96/100 (`en`) and 95/100 (`roman_ur`) control users at pi_0 0.90, and 36/100 and 31/100 at 0.99. The owner approved the change described in design.md ("Policy" and "Recurrence insights").
    - Tests first. Before changing any code, capture the current output as a fixture. With a throwaway script under `D:\mm-dev\tmp\` (not committed), run the current `score_candidates` and `select_insights` with the 0.1.0 policy values and `mc_samples` 2000 on the histories built in `tests/test_insights.py` and on a few seeded synthetic users (for example `synthetic_history.generate_cohort` with seed 7, 2 injected and 2 control users per language), at pi_0 0.90 and 0.99. Save the policy values, the history inputs (or the generator arguments) and every current output field (counts, span, gate result, both Pi values, keys, evidence ids, questions) to `tests/fixtures/insights_day_none_expected.json`, and name the source commit in the test docstring.
    - New tests in `tests/test_insights_unit_multiplicity.py`: (a) `unit: day` with `multiplicity: none` reproduces the fixture exactly (every field that exists today, `policy_version` aside); (b) message-level `n`, `k`, `n_i`, `k_i`, `topic_days` and non-topic day count on a hand-made history with several messages per day, where day and message counts differ; (c) the corrected threshold for a known m (for example two topics passing the spread gates give m = 6 and a threshold of 1 - 0.10/6 at pi_0 0.90): a pair whose Pi lies between pi_0 and that threshold surfaces under `none` and not under `bonferroni`, m leaves out topics that fail a spread gate, and m does not drop when a key is rejected; (d) the Jeffreys gate uses the corrected threshold: a pair with primary Pi above it and Jeffreys Pi between pi_0 and it is blocked under `bonferroni` and passes under `none`; (e) the loader requires `unit` and `multiplicity` and rejects any other value.
    - Implement: in `app/reasoning/policy.py` add the required fields `unit: Literal["day", "message"]` and `multiplicity: Literal["none", "bonferroni"]`. Set `config/pattern_policy.yaml` to `pattern-policy-0.2.0` with `unit: message` and `multiplicity: bonferroni`, every other value unchanged, and comments that name decision 0006 and the approximation. In `app/reasoning/insights.py` implement unit counting in `score_candidates`, m and the corrected threshold in `select_insights` (a new optional `multiplicity` override beside `pi_0`), and the new `ScoredCandidate` and `PatternInsight` fields (with defaults on `PatternInsight`), as in design.md. Keep `score_candidates`, `select_insights`, `detect_pattern_insights` and their callers working (`app/chat/orchestrator.py`, `ml/eval/synthetic_eval.py`). The only orchestrator change is adding `unit`, `topic_days`, `m` and `threshold` to the trace pattern entries in `_build_trace`.
    - Existing tests: `tests/test_insights.py`, `tests/test_orchestrator_phase_c.py`, `tests/test_synthetic_eval.py` and `tests/test_pattern_policy.py` still pass. Adjust test inputs only where the new shipped defaults change an expected result, and say why in a comment (for example, `test_pattern_policy.py` expects version 0.1.0). Keep tests meaningful: under `message`, `test_at_most_two_insights_and_deterministic` is expected to surface no insight, because the study and money messages on the same days join the work baseline, so its cap check would pass vacuously. Pin `unit: day`, `multiplicity: none` in that test or change its inputs, and say why.
    - Docs: add a section to `mindmate/docs/decisions/0006-phase-c-reasoning-engine.md` with the 10.4 evidence, the two likely causes (not measured), the change, the honest framing (a Bonferroni-style approximation that treats Pi, a posterior probability of direction, like one minus a one-sided p-value; evaluated on synthetic data only) and the limitation (messages on the same day often share a mood, so message-level posteriors can be overconfident on real data; the generator draws emotions independently per message, so the evaluation cannot show this). In `mindmate/docs/MINDMATE_MASTER_PLAN.md` section 6, update the recurring-pattern formula to the message-level comparison, the spread gates and the corrected threshold, with a note pointing to decision 0006.
    - Environment (from the overview): work from `D:\MindMate FYP Project\mindmate\backend` with `.\.venv\Scripts\python.exe`; first set `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'` and pass `--basetemp=D:\mm-dev\pytest-tmp` to pytest. Drive C: is nearly full, so write nothing there. No dev servers, no network, no real LLM calls, no new dependency; do not commit (the orchestrator commits).
    - Verification: `pytest tests/test_insights_unit_multiplicity.py tests/test_insights.py tests/test_pattern_policy.py tests/test_orchestrator_phase_c.py tests/test_synthetic_eval.py tests/test_frame.py tests/test_content_guardrails.py`; `ruff check --no-cache .`.
    - _Requirements: 4.1, 4.2, 4.5, 4.6, 4.11, 4.12, 4.13, 4.14, 4.15, 4.16, 4.17, 4.18, 4.19_

- [x] 6. Concern ontology, alternatives and ranking (S4)
  - [x] 6.1 Content files and loaders
    - Add `config/concerns.yaml` and `config/alternatives.yaml` (each with `version`, `reviewed_by: ""`, `PENDING HUMAN REVIEW` header; small English draft; Roman Urdu draft marked the same) and `app/reasoning/concerns.py` loaders with validation: topics exist in the topic cues, 2 to 3 alternatives per concern per language, `match_terms` per alternative. Add `tests/fixtures/condition_denylist.txt` (condition names and vulnerability labels; not crisis content).
    - Tests (`tests/test_concern_loaders.py`, `tests/test_content_guardrails.py`): loaders accept shipped files and reject bad fixtures; every Phase C config file has `version`; every content file has the marker while `reviewed_by` is empty; no denylist term appears in labels, alternatives or templates (including the pattern question templates).
    - Verification: `pytest tests/test_concern_loaders.py tests/test_content_guardrails.py`.
    - _Requirements: 6.1, 6.2, 6.3, 14.1, 14.2, 14.3, 14.4_

  - [x] 6.2 Ranking and ambiguity
    - In `reasoning/concerns.py`: `concern_counts(items, ontology, thresholds)`, `rank_concerns(counts, policy) -> ConcernResult` (Dirichlet(1 + N), means, credible intervals for top two with the policy seed, `ambiguous` flag, `total_days`), and `present_concerns(result, language)` returning one concern only when not ambiguous, otherwise the top two or none.
    - Tests (`tests/test_concerns_rank.py`): clear winner is not ambiguous, near tie is ambiguous, total below `min_concern_days` is ambiguous, ambiguity with a single concern yields no single answer.
    - Verification: `pytest tests/test_concerns_rank.py`.
    - _Requirements: 6.4, 6.5, 6.6, 6.7, 6.8_

  - [ ]* 6.3 Write property test for concern counting and ambiguity
    - **Property 11: Concern counting and ambiguity**
    - File `tests/test_prop_concerns.py`.
    - **Validates: Requirements 6.4, 6.7, 6.8**

  - [ ]* 6.4 Write property test for presented alternatives
    - **Property 12: Presented concerns carry alternatives**
    - File `tests/test_prop_alternatives_in_frame.py` (uses the frame from task 7.4).
    - **Validates: Requirements 6.10**

  - [ ]* 6.5 Write property test for the alternatives loader
    - **Property 13: Alternatives loader accepts only 2 to 3 per language**
    - File `tests/test_prop_alternatives_loader.py`.
    - **Validates: Requirements 6.2**

- [x] 7. Decision table, ReasoningFrame and prompt (S5)
  - [x] 7.1 Extend the decision table
    - In `app/reasoning/engine.py` add defaulted `ReasoningInput` fields (`pattern_available`, `concern_available`, `concern_ambiguous`, `trend`) and conditions `pattern_available`, `concern_available`, `concern_ambiguous`, `trend_in`; unknown condition keys still raise `ValueError` naming the rule. Update `config/reasoning_rules.yaml` to `reasoning-rules-0.2.0`: add rule `ambiguous_concern_clarifies` after `low_confidence_clarifies`; update the header comment with the new inputs.
    - Tests: add cases to `tests/test_reasoning.py` (existing assertions unchanged; version prefix still `reasoning-rules-`).
    - Verification: `pytest tests/test_reasoning.py tests/test_chat_orchestrator.py`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [ ]* 7.2 Write property test for backward compatibility
    - **Property 15: Decision table is backward compatible**
    - File `tests/test_prop_rules_compat.py`.
    - **Validates: Requirements 7.2**

  - [ ]* 7.3 Write property test for precedence
    - **Property 16: Decision table precedence**
    - File `tests/test_prop_rules_precedence.py`.
    - **Validates: Requirements 7.5, 7.6, 7.7**

  - [x] 7.4 Implement `app/reasoning/frame.py`
    - `ReasoningFrame` (Pydantic, `extra="forbid"`), `ReasoningTrace` model, and `build_frame(...)` that assembles strategy, language, band `none`, truncated observations (the user's own words from the current message and evidence snippets), unconfirmed possible feelings (nuances), pattern question, evidence ids, alternatives, allowed claims and `must_end_with_question`. No frame for `crisis_response`.
    - Tests (`tests/test_frame.py`): fields populated, no pattern gives null question and empty alternatives, ambiguity gives zero or two allowed claims, crisis builds nothing, extra fields rejected.
    - Verification: `pytest tests/test_frame.py`.
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 8.9, 6.10_

  - [ ]* 7.5 Write property test for frame round trip
    - **Property 17: ReasoningFrame round trip and strictness**
    - File `tests/test_prop_frame_roundtrip.py`.
    - **Validates: Requirements 8.2, 8.7**

  - [ ]* 7.6 Write property test for bounded observations
    - **Property 18: Observations are bounded**
    - File `tests/test_prop_observations.py`.
    - **Validates: Requirements 8.3**

  - [x] 7.7 Frame-driven `build_prompt`
    - In `app/chat/persona.py` add `frame: ReasoningFrame | None = None` to `build_prompt`; when given, read strategy, emotion, possible feelings and pattern from the frame only and print possible feelings as "unconfirmed"; observations go in a delimited untrusted block. Bump `PERSONA_VERSION` to `persona-0.3.0`. Behavior without a frame is unchanged.
    - Tests: extend `tests/test_persona_prompt.py` (frame prompt contains the pattern question and the word unconfirmed; no-frame prompts identical to before).
    - Verification: `pytest tests/test_persona_prompt.py`.
    - _Requirements: 8.4, 8.6_

  - [ ]* 7.8 Write property test for frame authority
    - **Property 19: The frame is the only source of psychology in the prompt**
    - File `tests/test_prop_prompt_frame.py`.
    - **Validates: Requirements 8.6**

- [x] 8. Validator extensions
  - [x] 8.1 DOTALL and Roman Urdu pattern loader
    - In `app/validator/output_validator.py` compile patterns with `re.IGNORECASE | re.DOTALL`, add a `language` argument and `hard_violation` to `ValidationResult`, bump `VALIDATOR_VERSION` to `output-validator-0.2.0`. Add `app/validator/roman_ur_patterns.py` (schema, loader, `ValueError` naming an invalid regex) and `config/validator_roman_ur.yaml` (empty lists, `status: PENDING HUMAN REVIEW`, version). Apply Roman Urdu patterns when `language == "roman_ur"`; expose `roman_ur_patterns_loaded`.
    - Tests (`tests/test_validator_phase_c.py`, fixtures in `tests/fixtures/`): existing `test_output_validator.py` still passes; newline-split violation detected; fixture pattern file loads and matches; invalid regex raises; shipped empty file reports `roman_ur_patterns_loaded` false; `app/validator` imports nothing from `app.llm` (static scan).
    - Verification: `pytest tests/test_validator_phase_c.py tests/test_output_validator.py tests/test_safety_no_llm_import.py`.
    - _Requirements: 9.1, 9.8, 9.9, 9.10_

  - [x] 8.2 Grounding check
    - Add `app/validator/grounding.py` and call it from `validate_reply(..., frame=...)`: `ungrounded_claim`, `missing_question`, `missing_alternative` per design.md. `validate_or_fallback` accepts `frame`.
    - Tests (`tests/test_grounding.py`): a concern term outside `allowed_claims` is flagged; allowed term passes; trailing quote or bracket after `?` is fine; missing alternative flagged only when a pattern is offered; no frame means no grounding checks.
    - Verification: `pytest tests/test_grounding.py tests/test_output_validator.py`.
    - _Requirements: 9.2, 9.3_

  - [ ]* 8.3 Write property test for DOTALL
    - **Property 20: Hard-rule patterns survive line breaks**
    - File `tests/test_prop_dotall.py`.
    - **Validates: Requirements 9.1**

  - [ ]* 8.4 Write property test for grounding checks
    - **Property 21: Grounding checks**
    - File `tests/test_prop_grounding.py`.
    - **Validates: Requirements 9.2, 9.3**

- [x] 9. Orchestrator, trace, chat route and API
  - [x] 9.1 Phase C branch in `respond`
    - Add optional arguments `evidence_history`, `rejected_keys`, `mood_points` (all default `None`). When `evidence_history` is not `None`: build current-message evidence, compute insights, trend and concerns, call the extended decision table, build the frame, prompt via `frame=`, validate with the frame, regenerate at most once (shared budget with the repetition retry), record the `ReasoningTrace` in the result. When it is `None`: behavior identical to Phase B (legacy `detect_patterns`). Crisis path unchanged: no frame, no evidence, no LLM. Insights only for `reflect` or `support`. `ChatResult` gains `frame` and `reasoning_trace` (defaults `None`).
    - Tests (`tests/test_orchestrator_phase_c.py`, fake gateway): crisis never calls the gateway and creates no evidence; ambiguity gives `clarify`; grounding failure regenerates once then falls back; hard violation falls back without regeneration; no evidence history reproduces Phase B results (existing orchestrator tests pass unchanged).
    - Verification: `pytest tests/test_orchestrator_phase_c.py tests/test_chat_orchestrator.py tests/test_chat_insights.py tests/test_safety_layer.py`.
    - _Requirements: 8.9, 9.4, 9.5, 9.6, 9.7, 10.2, 10.4, 12.2, 12.3, 12.4, 12.5, 12.7_

  - [ ]* 9.2 Write property test for insight strategy gating
    - **Property 25: Insights only on reflect or support**
    - File `tests/test_prop_insight_strategy.py`.
    - **Validates: Requirements 12.5**

  - [ ]* 9.3 Write property test for the LLM call budget
    - **Property 22: LLM call budget**
    - File `tests/test_prop_llm_budget.py`; scripted fake gateway counting calls.
    - **Validates: Requirements 9.4, 9.5, 9.6**

  - [ ]* 9.4 Write property tests for trace round trip and no text in trace
    - **Property 23: Reasoning trace round trip**
    - **Property 2: Stored derived data never contains message text** (trace half)
    - File `tests/test_prop_trace.py`.
    - **Validates: Requirements 10.3, 10.5**

  - [x] 9.5 Chat route loads and stores evidence
    - In `app/api/chat.py`: after the consent gate, load evidence (last 90 days, at most 2000 rows), corrections and mood points through the repo (wrapped so any exception logs without content and falls back to no evidence), merge stored corrections with the client `dismissed_insights`, call `respond` with the new arguments, store the analysis with `reasoning_trace` and, for non-crisis messages, the new evidence item. `ChatResponse` shape stays compatible (insights built from Phase C insights).
    - Tests (`tests/test_chat_phase_c_route.py`, `consented_dev_user` fixture): after several seeded days of evidence a pattern is offered with evidence snippets; a stored correction suppresses it; repo failure still returns a reply; crisis stores no evidence; trace stored on the analysis; existing chat endpoint and persistence tests pass.
    - Verification: `pytest tests/test_chat_phase_c_route.py tests/test_chat_endpoint.py tests/test_chat_persistence.py tests/test_chat_api_contract.py`.
    - _Requirements: 1.1, 1.3, 10.2, 12.1, 12.4, 12.6_

  - [x] 9.6 Insight API
    - Add `app/api/insights.py` (register in `app/main.py`): `GET /v1/insights` and `POST /v1/insights/{key}/correction` behind `require_consent`, key validated against configured topics and difficult emotions (422 otherwise), response models added to `app/api/schemas.py`. Evidence entries carry day and the user's own message snippet from `list_message_snippets`.
    - Tests (`tests/test_insights_api.py`): shape, correction suppresses the insight, repeated correction keeps one row, 401 without token (with dev mode off), 403 without consent, 422 for unknown key, a second user sees nothing of the first user's data, no reason required.
    - Verification: `pytest tests/test_insights_api.py tests/test_auth_jwt.py`.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.8, 11.9_

  - [x] 9.7 Mood trend fields
    - In `app/api/mood.py` and `app/api/schemas.py` add an optional `trend` object (`label`, `n`, `s`, `z`, `p`, `sen_slope`, `policy_version`) computed with `classify_trend` over `mk_window_days`; `window_days` and `points` unchanged. Record in decision 0006 whether higher mood means better (checked against the frontend mood UI).
    - Tests (`tests/test_mood_trend_api.py`): fewer than 7 days gives `not_enough_evidence`; a rising 8-day log gives `rising`; old response fields unchanged.
    - Verification: `pytest tests/test_mood_trend_api.py tests/test_api_endpoints.py`.
    - _Requirements: 5.4, 5.5, 11.10_

- [x] 10. Synthetic-history evaluation (evaluation; first cut-line candidate)
  - [x] 10.1 Synthetic user generator
    - `ml/eval/synthetic_history.py`: seeded generator of users with 60 to 90 days, injected (topic, emotion) patterns with configured rates, no-pattern controls, per language (`en`, `roman_ur`); labels set directly; no model or LLM calls.
    - Tests (`tests/test_synthetic_generator.py`): same seed gives identical users; injected users contain the injected pair at the configured rate within tolerance; controls have equal rates across topic and non-topic days.
    - Verification: `pytest tests/test_synthetic_generator.py`.
    - _Requirements: 13.1, 13.7_

  - [x] 10.2 Evaluation runner and report writer
    - Runner feeds synthetic evidence into `detect_pattern_insights` with the shipped policy and a `pi_0` grid; reports per language: injected-pattern recall and false-insight rate as `x/n` with Wilson 95% intervals, policy version and seed in the header; never pools languages. Writes `mindmate/docs/eval_reports/synthetic_patterns.md` only when run as a script.
    - Tests (`tests/test_synthetic_eval.py`): small-seed run is deterministic; report text contains per-language sections, sample sizes and intervals, and the sentence that real-user performance is unmeasured.
    - Verification: `pytest tests/test_synthetic_eval.py`.
    - _Requirements: 13.2, 13.3, 13.4, 13.5, 13.6_

  - [ ]* 10.3 Write property test for evaluation reproducibility and Wilson bounds
    - **Property 26: Synthetic evaluation is reproducible and its intervals are valid**
    - File `tests/test_prop_synthetic.py`.
    - **Validates: Requirements 13.2, 13.5**

  - [x] 10.4 Run the evaluation and write the report
    - Run `.\.venv\Scripts\python.exe -m ml.eval.synthetic_history` (or the module path chosen in 10.2) once; keep the generated `docs/eval_reports/synthetic_patterns.md` unedited; add a UNVERIFIED line in `docs/data_manifest.md` stating that the synthetic data is not a real dataset. If the run shows poor recall or false insights, report the numbers as they are and note policy values stay placeholders.
    - Verification: the report exists and its numbers match a second run with the same seed.
    - _Requirements: 13.5, 13.6_

  - [x] 10.5 Re-run the evaluation with the ablation
    - Extend `ml/eval/synthetic_eval.py` as in design.md ("Synthetic evaluation"); do not change `synthetic_history.py`. Per language, score each user once per unit (`day`, `message`) with `score_candidates`, then apply `select_insights` to the cached candidates for each multiplicity (`none`, `bonferroni`) and each pi_0 (the shipped value and the grid 0.80, 0.90, 0.95, 0.99). Report per language, never pooled, for all four combinations: recall, the control false-insight rate and the injected-user false-insight rate, each as `x/n` with a Wilson 95% interval, with the shipped combination and pi_0 marked. The header gives the seed, policy version, real cohort sizes, Monte Carlo samples and generator settings, and states that the generator draws emotions independently per message, so the overconfidence that same-day mood dependence can cause in message-level posteriors cannot show up here. Put no timings or timestamps in the report. Add a `--units` option (default `day,message`).
    - Tests first, in `tests/test_synthetic_eval.py`: a small run is deterministic and has all four combinations per language; `units=("day",)` gives only the two day combinations; the cached path equals one `detect_pattern_insights` call per (unit, multiplicity, pi_0) and surfaces at least one insight; the report names each combination and the real sizes and keeps the existing statements (synthetic data, real-user performance unmeasured, never pooled). Change existing assertions only where the result structure changes, and say why.
    - Run, keeping tool output small: redirect long output to `D:\mm-dev\tmp\` and read summaries, because drive C: is nearly full. First copy the current report to `D:\mm-dev\tmp\synthetic_patterns_10_4.md`. Time a `--n 10` run written to `D:\mm-dev\tmp\`, then choose the largest `--n` up to 100 whose projected run takes under about 15 minutes. Run once to write `docs/eval_reports/synthetic_patterns.md` and keep that file unedited. Run again with `--out D:\mm-dev\tmp\synthetic_patterns_rerun.md` and confirm the two SHA-256 hashes are identical (`Get-FileHash`).
    - Confirm that `day` + `none` reproduces the committed 10.4 numbers (recall 100/100 in both languages; control false insights 96/100 `en` and 95/100 `roman_ur` at pi_0 0.90; the other rows as in the saved copy). Read them from the new report when `--n` is 100; otherwise run `--units day --n 100 --out D:\mm-dev\tmp\synthetic_day_n100.md`. If any number differs, stop and report.
    - Update the numbers in the "Generated data" section of `mindmate/docs/data_manifest.md` (cohort sizes, policy version, measured results for the shipped combination and for `day` + `none`). Report results as they are: if the shipped combination still shows many false insights, say so. Policy values stay placeholders and are not tuned in this task.
    - Environment (from the overview): work from `D:\MindMate FYP Project\mindmate\backend` with `.\.venv\Scripts\python.exe`; first set `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'` and pass `--basetemp=D:\mm-dev\pytest-tmp` to pytest. Drive C: is nearly full, so write nothing there. No dev servers, no network, no real LLM calls, no new dependency; do not commit (the orchestrator commits).
    - Verification: `pytest tests/test_synthetic_eval.py tests/test_synthetic_generator.py tests/test_insights.py`; `ruff check --no-cache .`; the report exists, its hash equals the rerun's hash, and `day` + `none` matches the 10.4 numbers.
    - _Requirements: 13.2, 13.3, 13.4, 13.5, 13.6, 13.8, 13.9_

- [x] 11. Final checkpoint - Ensure all tests pass
  - Run the full backend suite and `ruff check --no-cache .`; report skipped tests explicitly. Confirm `app/safety` has no import from `app/llm` and that no content file lacks its review marker. Ask the user if questions arise.
  - _Requirements: 12.7, 14.1, 14.2, 14.5_

- [x] 12. Guardrail follow-ups from the final checkpoint
  - Why: the existing import checks have gaps. `tests/test_safety_no_llm_import.py` resolves relative imports but ignores the imported names, so `from app import llm` and `from .. import llm` pass it. The check in `tests/test_validator_phase_c.py` is a line-start regex that misses `from app import llm` and every relative form. No test scans `app/reasoning`. Separately, `config/emotion_taxonomy.yaml` holds project-written Roman Urdu marker words, has no `PENDING HUMAN REVIEW` marker and is not in the marker check of `tests/test_content_guardrails.py`.
  - (a) Add `tests/test_no_llm_import_scan.py`, an AST scan of `app/safety`, `app/validator` and `app/reasoning` (Requirement 15.1). Write the scan as a function that takes the directory to scan and the root that gives the package names, so the self-test can run it on files under `tmp_path`. It reads every `.py` file in the three packages, subpackages included, parses it with `ast.parse` and walks the whole tree, so imports inside functions and `if TYPE_CHECKING:` blocks count. It turns every `Import` and `ImportFrom` into absolute dotted names. For a relative import, the file's own package comes from its path (level 1 is that package, each further level is one parent up), and for `from X import n` it checks both `X` and `X.n`, so `from app import llm` and `from .. import llm` both resolve to `app.llm`. A name is a violation when it equals `app.llm` or starts with `app.llm.`, so `app.llm_utils` is not flagged. Docstrings and comments that mention `app.llm` are not imports and are not flagged (several modules say so in their docstrings).
  - Self-test for (a), in the same file: for each of the five forms in Requirement 15.1, write a temporary violating module under pytest's `tmp_path`, laid out as `app/safety/...`, `app/validator/...` or `app/reasoning/...`, and assert that the scan reports it. Add a fixture in a subpackage directory (for example `app/safety/sub/x.py` with `from ...llm import x`) to prove the level arithmetic, and a clean fixture, with a docstring and a comment that mention `app.llm`, that the scan does not report. The module docstring says that dynamic imports (`importlib.import_module`, `__import__`) are out of scope. The real-code test asserts that each of the three directories exists and holds at least one module, so a wrong path cannot pass vacuously, and then asserts that the scan finds no violation. Keep `tests/test_safety_no_llm_import.py` and the tests in `tests/test_validator_phase_c.py` unchanged.
  - (b) In `config/emotion_taxonomy.yaml`, add a `PENDING HUMAN REVIEW` comment header at the top of the file, above the Roman Urdu marker words, in the shape of the first lines of `config/concerns.yaml`. The header says that the Roman Urdu marker words are a draft written by the project and not reviewed by a native speaker. Add `reviewed_by: ""` only if the loader in `app/emotion` and its tests tolerate an extra top-level key. When this task was written, `app/emotion/nuance.py` (`_load`, `tag_nuances`) read only `version` and `core`, and `tests/test_nuance.py` only calls `tag_nuances`, so the key looks safe; confirm by running those tests. If the key is not tolerated, use the comment header alone and say so in the report. Then add `emotion_taxonomy.yaml` to the `CONTENT` list in `tests/test_content_guardrails.py`; that check reads a missing `reviewed_by` as empty, so the marker is required. Change no label, word, weight or version: `git diff` of the taxonomy file must show only added comment lines and, at most, the `reviewed_by` line (Requirement 15.2).
  - Also search `config/*.yaml` for other files whose `roman_ur` lists are non-empty and confirm each carries the marker. Report any that does not, and leave it unedited. When this task was written, only the taxonomy lacked it; `dialogue_rules.yaml` carries the marker but is not in the `CONTENT` list, and adding it is out of scope here.
  - Environment (from the overview): work from `D:\MindMate FYP Project\mindmate\backend` with `.\.venv\Scripts\python.exe`; first set `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'` and pass `-p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp` to pytest. Drive C: is nearly full, so write nothing there and redirect any output longer than a screen to a file in `D:\mm-dev\tmp\`, then read only the summary lines. No dev servers, no network, no real LLM calls, no new dependency; do not commit (the orchestrator commits).
  - Verification: `pytest tests/test_no_llm_import_scan.py tests/test_content_guardrails.py tests/test_nuance.py tests/test_safety_no_llm_import.py tests/test_validator_phase_c.py`; then the full suite once, `pytest -q -rs` with output redirected to `D:\mm-dev\tmp\full_suite_task12.log` (it includes the Postgres tests, which start an ephemeral database in `backend/.pg_test`, so run it only while no other agent runs the suite); then `ruff check --no-cache .`. Report the passed and skipped counts from the last line of the log and every skip reason.
  - _Requirements: 15.1, 15.2_

- [x] 13. Update defense docs and master plan for Phase C
  - Documentation only (Requirement 15.3). Edit these five files and nothing else: `MindMate_AI_Master_Technical_Documentation.md`, `MindMate_AI_Implementation_Roadmap.md`, `MindMate_AI_Viva_Question_Bank.md` and `MindMate_AI_Architecture_Diagrams.md` in `mindmate/docs/defense/`, and `mindmate/docs/MINDMATE_MASTER_PLAN.md`. Change no code, config, decision record or evaluation report. Before the first edit, save `git status --short` to `D:\mm-dev\tmp\status_before_task13.txt`.
  - Verify facts in code and git first, and write only what you confirmed; mark the rest UNVERIFIED. Phase C commits come from `git log --oneline 7050cb6..HEAD`. That range also holds Phase B follow-ups (`242fbe7`, `6835776` and `6ecea69` when this task was written) and Phase C starts at `9363821`, so read each subject and list only Phase C commits, including any added after `779a310`. Also confirm: the routes `GET /v1/insights`, `POST /v1/insights/{key}/correction` and the `trend` field on `GET /v1/mood/trends`; the tables `evidence_items` and `insight_corrections` and the column `analyses.reasoning_trace`, all with RLS, and the new table count (9 in the init migration plus 2); the versions `pattern-policy-0.2.0` (message counting, bonferroni), `reasoning-rules-0.2.0`, `persona-0.3.0` and `output-validator-0.2.0`, read from the files; the grounding check and the empty Roman Urdu validator list; and the mood scale direction (decision 0006, item 5: confirmed against the API schema only, so how users read the unlabelled buttons stays UNVERIFIED). The RLS tests run on an ephemeral Postgres with an auth shim, not on a live Supabase project, so keep the live-run UNVERIFIED wording.
  - Fresh test counts, each run once with output redirected to `D:\mm-dev\tmp\`: backend `.\.venv\Scripts\python.exe -m pytest -q -rs -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp` from `mindmate\backend` (the Postgres tests start their own database, so run it only while no other agent runs tests); frontend `node_modules\.bin\vitest.cmd run` from `mindmate\frontend` after `$env:npm_config_cache='D:\mm-dev\npm-cache'`, never `npx`. Record the passed, failed and skipped counts and the commit they ran on, and use these numbers wherever a document states the current count (the roadmap, master document 2.6, the master plan and the viva rapid-fire table currently say 383 backend and 48 frontend). A count that is labelled with an older commit stays as it is. State ruff or ESLint results only if you ran them.
  - Master document (`MindMate_AI_Master_Technical_Documentation.md`): recompute the section 2.5 table with the weights unchanged, show the arithmetic as the current text does and label the total an estimate; update the component inventory and sections 2.4, 3.4, 3.5, 3.8, 3.10, 4.2 and 4.5 for the reasoning engine, API, schema, validator, persona and LLM input (the prompt now takes the ReasoningFrame); fix every statement Phase C made untrue (found when this task was written: `reads client-sent history only` and `IMPLEMENTED on client-sent history only` for the pattern detector, the English-only validator row in 2.4, and the "About the 57% figure" paragraph that credits the 62% to Phase B).
  - Synthetic evaluation, in the master document (a new subsection in section 8 that keeps the existing numbers): for each language, the four combinations of `day` and `message` with `none` and `bonferroni` at the shipped pi_0 (0.90), each with recall, the control false-insight rate and the injected-user false-insight rate as `x/n` with its Wilson interval, copied from `docs/eval_reports/synthetic_patterns.md`. Put the cohort size next to every number: that report uses 50 injected and 50 control users per language, and the older task 10.4 figures used 100, so do not mix them. State the limits: the data is synthetic; the two languages differ only by the generator seed, so the Roman Urdu rows do not test Roman Urdu topic or emotion handling; emotions are drawn independently per message, so same-day mood dependence is not tested; the policy values are placeholders; real-user performance is unmeasured.
  - Completion figures to verify and justify (change a figure only with a stated reason in the document): `Reasoning engine on stored history` 15% to 85% (all core S2 to S5, the frame, the trace, the insights API and the synthetic evaluation are done and tested; remaining: human review of content, validation on real users and the deferred property tests), `Evaluation and ablation` 25% to 40%, and `Mood, memory, consent, export APIs` 90% to 95%. With weights 10, 8 and 4 the rows move by +7.0, +1.2 and +0.2 points, so the expected total is 61.5 + 8.4 = 69.9 (about 70%). Check the evidence for each row in code and tests before keeping its figure, add a "why each row changed" line per row in the style of the existing ones (with commits), and if any figure changes, recompute the total with the same arithmetic.
  - Roadmap (`MindMate_AI_Implementation_Roadmap.md`): update the status line (commit, fresh counts, the new estimate with its reference to master document 2.5); mark Step 5 (Phase C) done with its commits and decision 0006; replace the planned module names in Step 5 with the real ones (the code has `insights.py`, `concerns.py` and `policy.py` in `app/reasoning` and `classify_trend` in `app/longitudinal/trend.py`, where Step 5 says `patterns.py` and `concern.py`); in the "Expected completion after each step" table, give the "now" row the new total and keep the "not recomputed (UNVERIFIED)" label on projected rows that you do not recompute; and add the three Phase C rows and the new total to the "Rows that changed" line. Keep the open human work visible: review of topic cues, the concern ontology and alternatives, the Roman Urdu validator patterns, and the Roman Urdu marker words in `emotion_taxonomy.yaml`.
  - Viva bank (`MindMate_AI_Viva_Question_Bank.md`): fix Q28, which ends "It is planned, not implemented" (the trend is implemented as `classify_trend` and returned by `GET /v1/mood/trends`; keep the worked example and the limits). Fix the other statements Phase C made untrue (found when this task was written: Q26 says the reasoning engine is not built, Q27 says "Planned Beta-Binomial model", Q72 lists reasoning on stored evidence as future work, and the rapid-fire rows for test counts and for the number of tables). Add 6 to 8 new questions, numbered from Q73 with Q1 to Q72 unchanged, in a new section after section 13 (move the rapid-fire heading down one number and update any reference to it). Grade each like the others and answer honestly: reason first, then evidence, then limitation. One question per topic: why Beta-Binomial and Mann-Kendall, why the Bonferroni-style correction and its limits, what the evaluation showed and did not show, why corrections are stored server-side, how the frame and the grounding check keep the LLM from stating unstated causes, and what is still human-authored. Split a topic into two questions if it needs it (for example Beta-Binomial and Mann-Kendall), up to 8 in total.
  - Diagrams (`MindMate_AI_Architecture_Diagrams.md`): show the evidence store (`evidence_items`, `insight_corrections`, `analyses.reasoning_trace`), the reasoning stages (evidence, recurrence and trend, concern ranking, decision table, ReasoningFrame, validator with grounding check) and the insights API. Update D1, D2 and D5 and the header (it names commit `586d318`, and the D5 title says "not yet used by the app") instead of leaving old diagrams beside new ones that contradict them, and update D6 where it labels S2 to S5 as planned. Add a new diagram only where an existing one cannot carry the stages. Keep valid Mermaid in the syntax the file already uses, and keep the IMPLEMENTED and PLANNED labels accurate.
  - Master plan (`mindmate/docs/MINDMATE_MASTER_PLAN.md`): mark Phase C done for the core path in the phase table (row `C`, in the style of the Phase B row, with commits, decision 0006 and the tests that cover it); update the status tag of section 6 to what is true (core path implemented, content pending human review, real-user performance unmeasured); fix the tier C line in section 7, which says "No `evidence_items` table"; and record that the owner deferred the optional property tests. Count them in `.kiro/specs/phase-c-reasoning-engine/tasks.md` before writing the number: it holds 26 unchecked `*` sub-tasks that name 27 property entries (Property 2 is split between 4.3 and 9.4), and the owner's figure is 27, so write "27 optional property tests (26 sub-tasks)" or the verified equivalent. Keep the existing pointer to decision 0006 in section 6.
  - Writing rules: leave Roman Urdu content unchanged, invent nothing, mark unconfirmed items UNVERIFIED, avoid em-dash chains, and keep each document's structure and tone. Every evaluation number in the documents must appear in `docs/eval_reports/synthetic_patterns.md`.
  - Environment (from the overview): first set `$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'`. Drive C: is nearly full, so write nothing there and redirect any output longer than a screen to a file in `D:\mm-dev\tmp\`, then read only the summary lines. No dev servers, no network, no real LLM calls, no new dependency; do not commit (the orchestrator commits).
  - Verification: grep the five files for stale claims (`about 62%`, `62%`, `planned, not implemented` for the trend, `no insights endpoint`, and the phrases found while editing, such as `client-sent`, `not yet used by the app`, `586d318` and the old counts `383` and `48`); every hit is gone, rewritten, or kept on purpose with its older commit label, and the report lists the ones kept. Re-add the section 2.5 table: each row's Points equals Weight x Done, the weights sum to 100 and the Points sum equals the stated total. Each test count in the documents equals the fresh run. Every evaluation number appears in `docs/eval_reports/synthetic_patterns.md` (spot-check by grep). The Mermaid code fences are balanced. `git status --short` compared with `status_before_task13.txt` shows only the five files newly modified; leave untracked files such as `.vscode/` and the `tasks.meta.json` files alone.
  - _Requirements: 15.3_

## Notes

- Tasks marked with `*` are property-based test sub-tasks. They are part of the plan (the project rule is test-first) but can be deferred if time is short; the unit and example tests inside each implementation sub-task still cover the core behavior.
- Task 10 is the cut-line candidate: if time runs out after Task 9, drop Task 10 and keep the shipped placeholder policy values, marked as unevaluated.
- Frontend work (insights screen, correction button, trend display) is out of scope for this spec.
- Owner decisions needed later and recorded in decision 0006: pi_0, minimum counts, `min_non_topic_days`, review of all content files, Roman Urdu validator patterns, timezone handling.
- Sub-tasks 5.5 and 10.5 were added after the task 10.4 evaluation. The heading lines of tasks 5 and 10 keep their checkboxes because task IDs are tracked by heading text; the two new sub-tasks are open.
- Tasks 12 and 13 were added after the final checkpoint (task 11) at the owner's request. Task 11 keeps its checked box. Task 12 runs before task 13 because the defense documents quote the final test counts.
