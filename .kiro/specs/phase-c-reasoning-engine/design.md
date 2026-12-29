# Design Document

## Overview

Phase C adds stages S2 (evidence), S3 (patterns, trend), S4 (concern) and S5 (strategy) of the Psychological Reasoning Engine, a typed `ReasoningFrame`, validator grounding checks, a stored reasoning trace, insight endpoints, and a synthetic evaluation. It extends the Phase B codebase and keeps three existing behaviors: the pure function `respond(...)` in `app/chat/orchestrator.py`, the repository protocol with an in-memory and a Postgres implementation, and the YAML decision table.

Key decisions and reasons:

| Decision | Choice | Reason |
|---|---|---|
| Statistics library | Python stdlib only (`random.Random(seed).betavariate`, `math.erf`, `statistics.median`) | `numpy`/`scipy` are not core dependencies (numpy arrives only through the `ml` extra). Sample sizes are small, so pure Python is fast enough. No new runtime dependency. |
| Evidence storage | New table `evidence_items` (derived data only, no message text) | Needed for per-day counts. Text stays in `messages`, which already has RLS. Snippets shown to users are joined from `messages` at read time. |
| Corrections storage | New table `insight_corrections`, unique `(user_id, insight_key)` | Today `dismissed_insights` is a client-sent list, which is lost on a new device. Server storage makes suppression durable and RLS-protected. |
| Reasoning trace | New column `analyses.reasoning_trace jsonb` | `provenance` stays "versions and model names only". The trace has probabilities and ids, so it gets its own column named in master plan section 6. No message text in either. |
| Config for thresholds | New `config/pattern_policy.yaml` | `thresholds.yaml` is a flat float map (the engine casts every non-`version` value to `float`), so non-float or structured policy does not fit there. |
| Topic cues | Reuse `config/pattern_topics.yaml` (version `pattern-topics-0.1.0`) | It already exists with `en` and `roman_ur` markers. Phase C adds a review header and a `reviewed_by` field only. |
| New strategies | None. Four strategies stay (`crisis_response`, `clarify`, `reflect`, `support`) | `acts.py` and `persona.py` key on these. New rule conditions change which one is chosen; the pattern wording travels in the frame. |
| Day boundary | UTC calendar day | `profiles` has no timezone column. Local-time days would need a timezone field (UNVERIFIED impact; recorded as a limitation). |
| Backward compatibility | `respond(...)` takes new optional arguments; with none given it behaves as in Phase B | Existing tests (`test_chat_orchestrator.py`, `test_chat_insights.py`, `test_reasoning.py`) keep passing. |
| Property-based testing library | `hypothesis`, pinned in the `dev` extra | It is not a current dependency (searched `pyproject.toml` and tests). Task 1 confirms the exact latest 6.x pin on PyPI before adding it. If it cannot be confirmed, the property tests use seeded `random` loops with 100+ iterations and the one-line reason is recorded. |

## Architecture

```mermaid
flowchart TD
    A[POST /v1/chat] --> B[safety check_crisis]
    B -- crisis --> Z[fixed response, no LLM, no evidence]
    B -- not crisis --> C[language id + emotion distribution]
    C --> D[S2 evidence extract: topics + day]
    D --> E[load evidence + corrections via repo, RLS]
    E --> F[S3 recurrence posterior + Pattern_Insight]
    E --> G[S3 mood trend: Mann-Kendall]
    E --> H[S4 concern posterior + ambiguity]
    F --> I[S5 decision table]
    G --> I
    H --> I
    I --> J[ReasoningFrame]
    J --> K[build_prompt from frame]
    K --> L[LLM gateway, PII-masked]
    L --> M[validator: hard rules + grounding]
    M -- grounding fail --> N[regenerate once, stricter]
    N --> M
    M -- fail again --> O[template fallback]
    M --> P[store message, analysis + reasoning_trace, evidence_item]
```

Module layout (all under `mindmate/backend/app`, following `structure.md`):

| Path | Responsibility | New / changed |
|---|---|---|
| `longitudinal/stats.py` | Pure math: `mann_kendall`, `sen_slope`, `beta_posterior`, `prob_greater`, `dirichlet_posterior`, `credible_interval`, `wilson_interval` | new |
| `longitudinal/trend.py` | `compute_trend` (display, unchanged) plus `classify_trend(points, policy)`; EWMA stays display-only | changed |
| `reasoning/policy.py` | `PatternPolicy` model + `load_policy()` | new |
| `reasoning/evidence.py` | `EvidenceItem` model, `extract_topics(text, language, cues)`, `build_evidence(...)`, `topic_days`/`emotion_days` aggregation | new |
| `reasoning/insights.py` | Recurrence posterior per (emotion, topic), policy gate, `PatternInsight` | new |
| `reasoning/concerns.py` | Concern ontology + alternatives loaders, Dirichlet ranking, ambiguity | new |
| `reasoning/frame.py` | `ReasoningFrame`, `build_frame(...)`, `ReasoningTrace` | new |
| `reasoning/engine.py` | Extra `ReasoningInput` fields and rule conditions | changed |
| `chat/persona.py` | `build_prompt(frame=...)` | changed |
| `chat/orchestrator.py` | Phase C branch in `respond` | changed |
| `validator/output_validator.py` | DOTALL, `frame` argument | changed |
| `validator/grounding.py` | Grounding and question/alternative checks | new |
| `validator/roman_ur_patterns.py` | Schema + loader for human-authored patterns | new |
| `db/repository.py`, `db/postgres.py` | Evidence, corrections, trace, export/delete | changed |
| `api/insights.py` | `GET /v1/insights`, `POST /v1/insights/{key}/correction` | new |
| `api/mood.py`, `api/schemas.py` | Optional trend fields | changed |
| `ml/eval/synthetic_history.py`, `ml/eval/synthetic_eval.py` | Seeded generator; evaluation runner with the unit and multiplicity ablation, and report writer | new |

Import rules: `app/safety` is not touched and still imports nothing from `app/llm`. `app/validator` and `app/reasoning` do not import `app/llm`; only `chat/orchestrator.py` does, as today.

## Components and Interfaces

### Statistics (`longitudinal/stats.py`)

```python
@dataclass(frozen=True)
class MannKendall:
    n: int; s: int; var_s: float; z: float; p: float; sen_slope: float

def mann_kendall(x: Sequence[float]) -> MannKendall: ...
def sen_slope(x: Sequence[float]) -> float: ...           # median of (x_j - x_i)/(j - i), i < j
def beta_posterior(k: int, n: int, a: float) -> tuple[float, float]: ...   # (a + k, a + n - k)
def beta_mean(alpha: float, beta: float) -> float: ...
def prob_greater(t: tuple[float, float], i: tuple[float, float],
                 *, samples: int, seed: int) -> float: ...   # P(theta_t > theta_i)
def dirichlet_posterior(counts: Sequence[int]) -> list[float]: ...        # 1 + N
def dirichlet_means(alpha: Sequence[float]) -> list[float]: ...
def credible_interval(alpha: Sequence[float], index: int, *,
                      level: float, samples: int, seed: int) -> tuple[float, float]: ...
def wilson_interval(successes: int, n: int, z: float = 1.96) -> tuple[float, float]: ...
```

Mann-Kendall follows master plan section 6: `S = sum_{i<j} sgn(x_j - x_i)`, tie-corrected variance, continuity-corrected `Z`, two-sided `p = 2 * (1 - Phi(|Z|))` with `Phi` from `math.erf`. `credible_interval` samples the marginal Beta(alpha_c, alpha_0 - alpha_c) with `random.Random(seed)`. `prob_greater` draws `samples` pairs with one `Random(seed)` instance, so results are reproducible.

Hand-check for the plan example: x = [4,3,3,2,2,3,2], n = 7, tie groups of size 3 (value 3) and 3 (value 2). Var = [7·6·19 − (3·2·11 + 3·2·11)] / 18 = (798 − 132) / 18 = 37; Z = (−11 + 1)/√37 = −1.644; two-sided p ≈ 0.100.

Beta example: with a = 1, Beta(5, 2) arises from k = 4, n = 5 (mean 5/7 = 0.714) and Beta(6, 16) from k = 5, n = 20 (mean 6/22 = 0.273). The plan's "P ≈ 0.99" value is not re-derived in this design; Task 2 computes it with a fixed seed and records the real number. If it differs from 0.99 the test asserts the computed value and notes the plan's figure as UNVERIFIED.

### Policy (`reasoning/policy.py`, `config/pattern_policy.yaml`)

```yaml
# PLACEHOLDER VALUES awaiting owner + supervisor approval (see docs/decisions).
version: "pattern-policy-0.2.0"
pi_0: 0.90
unit: message                  # day | message; approach approved by the owner (decision 0006)
multiplicity: bonferroni       # none | bonferroni; approach approved by the owner (decision 0006)
min_topic_days: 3
min_span_days: 14
min_non_topic_days: 3          # design assumption, not in master plan; owner to confirm
require_prior_robust: true     # Jeffreys Pi must also reach the corrected threshold
priors: {primary: 1.0, jeffreys: 0.5}
mk_min_n: 7
mk_alpha: 0.05
mk_window_days: 30
min_concern_days: 3
credible_level: 0.95
mc_samples: 20000
seed: 20260101
observation_max_chars: 120
```

`pattern-policy-0.2.0` differs from 0.1.0 only in `version`, `unit` and `multiplicity`. The combination `unit: day` with `multiplicity: none` is therefore the 0.1.0 policy, which task 10.5 uses to reproduce the task 10.4 numbers. In `PatternPolicy`, `unit` is `Literal["day", "message"]` and `multiplicity` is `Literal["none", "bonferroni"]`. Both are required, like every other field. A file without them (a 0.1.0 file, for example) fails validation, so the engine shows no insights instead of silently counting days without a correction. The meaning of both settings is in "Recurrence insights" below.

`load_policy(path=None) -> PatternPolicy | None` validates ranges with Pydantic and returns `None` on a missing or invalid file; callers treat `None` as "no insights, trend not_enough_evidence" and the trace records `pattern_policy_version: "unavailable"`.

### Evidence (`reasoning/evidence.py`)

```python
class EvidenceItem(BaseModel):
    id: str | None; message_id: str; day: date; language: str
    topics: list[str]; emotion_probs: dict[str, float] | None
    topic_cues_version: str; model_version: str | None

def extract_topics(text: str, language: str, cues: TopicCues) -> list[str]: ...
def topic_days(items, topic) -> set[date]
def emotion_days(items, emotion, min_conf) -> set[date]
```

`extract_topics` uses the same word-boundary match as the existing `patterns._has` (`(?<!\w)marker(?!\w)`), lower-cased, with markers from the language of the message (`en` or `roman_ur`). The text is not stored. Output is sorted for determinism. `TopicCues` is a loader with schema validation; load failure returns an empty cue set and the trace records the version as `unavailable`.

Emotion day rule: a day is an Emotion_Day for emotion e if any item that day has `argmax(emotion_probs) == e` and `max(emotion_probs) >= threshold.clarify` (0.55 today, a placeholder; read from `thresholds.yaml` at call time). Items with a null distribution never count as Emotion_Days but still count as topic or non-topic days. This means low-confidence labels cannot create patterns.

### Recurrence insights (`reasoning/insights.py`)

Why the comparison has two settings: the task 10.4 evaluation of `pattern-policy-0.1.0` (`docs/eval_reports/synthetic_patterns.md`) found recall 100/100 in both languages, but false insights for 96/100 (`en`) and 95/100 (`roman_ur`) control users at pi_0 0.90, and still 36/100 and 31/100 at 0.99. Two causes are likely but not yet measured. (1) Each user is tested on up to 18 (topic, emotion) pairs with no multiplicity correction. (2) Day-level counting links topic and emotion through the number of messages per day: a day with more messages is more likely to be both a topic-day and an emotion-day, even when topic and emotion are unrelated within each message. The owner approved two policy settings, `unit` (`day` or `message`) and `multiplicity` (`none` or `bonferroni`). `pattern-policy-0.2.0` ships `message` + `bonferroni`. `day` + `none` is the 0.1.0 behaviour and stays available so that task 10.5 can compare all four combinations.

For each topic c and difficult emotion e (sadness, fear_anxiety, anger) of one user's history, `T` is the set of Topic_Days of c, `span(T)` is the number of days from the first to the last Topic_Day, and `E` is the set of Emotion_Days of e. `T` and `span(T)` are the same under both units. The counts depend on `unit`:

| Quantity | `unit: day` (0.1.0, unchanged) | `unit: message` |
|---|---|---|
| `n`, `k` (topic side) | `n = len(T)`; `k = len(T & E)` | `n` = items that contain c; `k` = those that are Emotion_Messages of e |
| `n_i`, `k_i` (non-topic side) | `N` = days with at least one item, minus `T`; `n_i = len(N)`; `k_i = len(N & E)` | `n_i` = items that do not contain c; `k_i` = those that are Emotion_Messages of e |
| Non-topic days (for the gate) | `len(N)` | distinct days with at least one item that does not contain c |
| Evidence ids | up to 5 most recent items on days in `T & E` | up to 5 most recent items that contain c and are Emotion_Messages of e |

An Emotion_Message applies the Emotion_Day rule to one item: top emotion e with confidence at or above `threshold.clarify`. Items with a null distribution or a lower confidence count in `n` or `n_i` but never in `k` or `k_i`, the same way such items count under `unit: day`. The per-item test reuses the `emotion_days` rule (for example by calling it on a one-item list), so the emotion rule keeps one definition and `evidence.py` is unchanged.

1. Spread gates, the same for both units: `len(T) >= min_topic_days`, `span(T) >= min_span_days` and non-topic days `>= min_non_topic_days`. They stop one bad day from making a pattern: the topic must come up on separate days at least two weeks apart, and the baseline must come from several days.
2. For `a` in (primary, jeffreys): `theta_t ~ Beta(a + k, a + n − k)`, `theta_i ~ Beta(a + k_i, a + n_i − k_i)`, `pi_a = prob_greater(...)` with the policy sample count and seed (unchanged).
3. `m` = the number of (topic, difficult emotion) pairs of the history whose topic passes the spread gates: 3 per passing topic, at most 18 with the 6 shipped topics. Corrections do not change `m`. Rejecting one insight therefore never lowers the bar for another, and production computes `m` the same way as the evaluation, which passes no corrections.
4. Threshold `t`: `pi_0` for `multiplicity: none`; `1 − (1 − pi_0) / m` for `bonferroni` (pi_0 0.90 with m = 18 gives about 0.99444). When `m = 0` no pair passes the spread gates, so `t` is never computed.
5. Gate: the spread gates pass, `pi_primary >= t`, `pi_jeffreys >= t` if `require_prior_robust`, and the key has no correction. The Jeffreys robustness gate uses the same corrected threshold.
6. Key = `"<topic>:<emotion>"` (same format as today's `Insight.key`). The question text reuses the hedged templates from `patterns.py` (with "or am I off?" wording) and is moved to a shared helper so both detectors produce the same wording. Evidence ids are chosen as in the table.

`bonferroni` is a Bonferroni-style approximation. It treats Pi, a posterior probability of direction, like one minus a one-sided p-value. Bonferroni's family-wise bound holds for valid p-values under any dependence; Pi is not a p-value, so no family-wise error rate is guaranteed. The setting is evaluated on synthetic data only (task 10.5).

Output `PatternInsight(key, topic, emotion, pi_primary, pi_jeffreys, n, k, n_i, k_i, evidence_ids, question, policy_version, unit, topic_days, m, threshold)`. The last four fields are new and have defaults, so existing constructors keep working. `n`, `k`, `n_i` and `k_i` are counts in the policy's unit. `topic_days` is `len(T)` under both units and is the value the Insight API reports as `n_topic_days`. `m` and `threshold` (the `t` actually applied) are recorded under both multiplicity settings. At most `max_insights` (2) are returned, sorted by `pi_primary` then key. No cause is asserted: the template says the two came up together.

The public functions keep their signatures, so their callers (`chat/orchestrator.py`, `ml/eval/synthetic_eval.py`) keep working:

- `score_candidates(items, *, policy, thresholds, topics)` counts in `policy.unit`. `ScoredCandidate` gains `unit`, `topic_days` and `non_topic_days` (the gate count). Its Pi values stay lazy and cached per candidate.
- `select_insights(candidates, *, rejected_keys=frozenset(), pi_0=None, multiplicity=None)` takes the candidates of one history, computes `m` from them and applies the gate. `pi_0` and the new `multiplicity` replace the values of the policy the candidates were scored with (used by the sensitivity grid and the ablation); every other value stays as scored.
- `detect_pattern_insights(...)` is unchanged: `score_candidates`, then `select_insights`.

The only orchestrator change is in `_build_trace`: each trace pattern entry gains `unit`, `topic_days`, `m` and `threshold` (Requirement 4.19). The concern ranking (S4) keeps counting concern-days; only the recurrence comparison changes.

### Mood trend (`longitudinal/trend.py`)

`classify_trend(points, policy) -> TrendResult` takes the daily average series (the existing `compute_trend` output restricted to `mk_window_days`) and returns `label` (`rising`, `falling`, `not_enough_evidence`) plus `n`, `s`, `z`, `p`, `sen_slope`. Rule: `n < mk_min_n` gives `not_enough_evidence`; else `p < mk_alpha` gives `rising` if `S > 0` and `falling` if `S < 0`; otherwise `not_enough_evidence`. Assumption: a higher mood value means a better mood. Task 9.7 confirmed it against the API schema and the frontend mood UI (decision 0006, item 5; the mood screen does not label the ends of the scale). The display EWMA, if present, is not read.

### Concerns (`reasoning/concerns.py`)

Files: `config/concerns.yaml` (ids, labels, topic keys, `reviewed_by`, version) and `config/alternatives.yaml` (per concern, per language, 2 to 3 short alternatives with `match_terms` used by the validator). Both start with `# PENDING HUMAN REVIEW`. A small English draft (about 5 concerns reusing the master plan examples: academic pressure, sleep and overload, family tension, money worry, connection, self-criticism) may ship with that marker; the `roman_ur` entries are drafted and marked the same; none is presented as reviewed. The loader enforces 2 to 3 alternatives per concern per language.

Ranking: `N_c` = days on which any topic of concern c occurred on a difficult Emotion_Day (stored evidence plus the current message). `alpha = 1 + N`. Means = `alpha_c / sum(alpha)`. Intervals for the top two concerns come from `credible_interval`. `ambiguous = (sum(N) < min_concern_days) or intervals overlap`. When ambiguous and at least two concerns have `N_c >= 1`, the frame lists both; when fewer, it lists none.

Decision inputs from the ranking: `concern_available` is true only when a topic of the current message belongs to a concern with `N_c >= 1`. `concern_ambiguous` is true when `ambiguous` holds and fewer than two concerns have `N_c >= 1`. The decision table selects `clarify` only when both are true, so a message that touches no concern with a concern-day keeps its usual strategy. The topic condition matters because, with the shipped placeholders (7 concerns, `pattern-policy-0.1.0` at the time; `pattern-policy-0.2.0` keeps every value the concern ranking reads), a single concern stays ambiguous until it has 6 concern-days; without the condition every confident message in that period would be a `clarify` turn.

### Decision table (`reasoning/engine.py`, `config/reasoning_rules.yaml`)

`ReasoningInput` gains defaulted fields: `pattern_available: bool = False`, `concern_ambiguous: bool = False`, `concern_available: bool = False`, `trend: str = "not_enough_evidence"`. New conditions: `pattern_available`, `concern_ambiguous`, `concern_available`, `trend_in`. Rules in order (version bumps to `reasoning-rules-0.2.0`):

1. `crisis_overrides_everything` (unchanged)
2. `low_confidence_clarifies` (unchanged)
3. `ambiguous_concern_clarifies`: `concern_available: true`, `concern_ambiguous: true` gives `clarify`
4. `confident_distress_reflects`, 5. `confident_positive_supports` (unchanged)

The orchestrator fills `concern_available` and `concern_ambiguous` as defined under "Decision inputs from the ranking" in the Concerns section: rule 3 fires only when the current message touches an ambiguous concern that has at least one concern-day. With every new field at its default, rules 3 is skipped and the table equals version 0.1.0. `trend_in` and `pattern_available` are available to rules; Phase C ships them in the table only where a rule needs them (the pattern question rides on `reflect`/`support`), so they are implemented, validated, tested and documented but not required by the shipped rules. `pattern_available` and `trend` are therefore recorded in the trace for audit.

### ReasoningFrame (`reasoning/frame.py`)

```python
class ReasoningFrame(BaseModel):
    model_config = ConfigDict(extra="forbid")
    strategy: Literal["clarify", "reflect", "support"]
    language: Literal["en", "roman_ur"]
    band: Literal["none", "elevated"]           # S0 band; "crisis" never reaches a frame
    observations: list[str]                     # user's own words, truncated
    possible_feelings: list[str]                # unconfirmed nuance labels
    emotion: str | None                         # possibly uncertain
    pattern_question: str | None
    evidence_ids: list[str]
    alternatives: list[str]
    allowed_claims: list[str]                   # concern terms the reply may mention
    must_end_with_question: bool
```

`band` is `"none"` today because the safety layer returns only crisis or not; the field exists for S0 elevated bands (UNVERIFIED whether the safety detector will expose them; it is always `"none"` in Phase C). `must_end_with_question` is true when `pattern_question` is set or strategy is `clarify`, unless the turn's dialogue act forbids a question. The acts that forbid one are `summarize` and `offer_guidance` (always) and `discuss` when the user's message is a question; `persona.act_forbids_question` encodes this and matches the act guidance in the prompt. On such a turn the frame also has no `pattern_question` (so no pattern evidence ids or alternatives) and `respond` returns no insight; the insight can surface on a later turn. The strategy is unchanged, so its guidance (for `clarify`: do not guess) still reaches the prompt. `allowed_claims` is the label of the presented concern (or both when ambiguous) in the user's language, and is empty when no concern is presented.

`build_prompt(frame=...)`: when given, `strategy`, `emotion`, `evidence` (possible feelings and pattern) are read from the frame and the legacy arguments are ignored. Observations go inside a delimited untrusted block like the conversation block. The old arguments keep working when `frame` is `None`.

### Validator (`validator/`)

- `output_validator.py`: patterns compiled with `re.IGNORECASE | re.DOTALL`. `validate_reply(text, *, language="en", frame=None)` runs the hard rules, then Roman Urdu patterns when `language == "roman_ur"`, then grounding when a frame is given. `ValidationResult.violations` keeps hard-rule category names and adds `ungrounded_claim`, `missing_question`, `missing_alternative`. A new property `hard_violation` is true for the original three categories.
- `grounding.py`: `concern_terms(language)` reads every concern label for the language from the concern loader; a reply that contains any such term (word-boundary, case-insensitive) not in `frame.allowed_claims` is `ungrounded_claim`. When `frame.must_end_with_question` the reply, after stripping trailing whitespace, quotes and brackets, must end in `?`. When `frame.pattern_question` is set, the reply must contain at least one `match_term` of the frame's alternatives.
- `roman_ur_patterns.py`: schema `{version, status, diagnosis: [regex], medication: [regex], unstated_cause: [regex]}`; loader compiles each pattern (invalid regex raises `ValueError` naming the pattern). `config/validator_roman_ur.yaml` ships with empty lists and `status: PENDING HUMAN REVIEW`. Tests use fixture files in `tests/fixtures/`.
- Residual risk, stated honestly: while the Roman Urdu list is empty, Roman Urdu drafts get only the English hard-rule patterns, the frame grounding and the question check. This is recorded in the trace (`roman_ur_patterns_loaded: false`) and in the evaluation report.

Orchestrator flow: draft, validate. Hard violation gives the template immediately (as today). Grounding violation or repetition gives one regeneration with an instruction naming the failed requirement. The regeneration budget is one per user message, shared with the existing repetition retry. A second failure gives `neutral_fallback_template` (or `fallback_template` when an emotion exists), as today.

`ChatResult` (`chat/orchestrator.py`) keeps its Phase B fields and adds three, each `None` on the crisis path and when no evidence history is passed: `frame` (the ReasoningFrame; also `None` when a Phase C config file failed), `reasoning_trace` (`pipeline` is `phase_c`, or `phase_b_fallback` when a config file failed) and `evidence_item` (this message's evidence item; its `message_id` is the placeholder `current` until the chat route stores the message in task 9.5). `insights` holds Phase B `Insight` objects without evidence history and Phase C `PatternInsight` objects with it. With evidence history it is empty unless the Phase C config loaded, the strategy is `reflect` or `support` and the dialogue act allows a question.

### Repository and API

Repository protocol additions (in-memory and Postgres):

```python
def add_evidence(self, user_id, message_id, *, day, language, topics, emotion_probs,
                 topic_cues_version, model_version) -> dict
def list_evidence(self, user_id, since: date | None = None, limit: int = 2000) -> list[dict]
def list_message_snippets(self, user_id, message_ids: list[str]) -> dict[str, str]
def upsert_insight_correction(self, user_id, insight_key, status: str) -> dict
def list_insight_corrections(self, user_id) -> list[dict]
add_analysis(..., reasoning_trace: dict | None = None)   # new optional keyword
```

`export_all` adds `evidence_items` and `insight_corrections`; `analyses` rows include `reasoning_trace`. `delete_all` deletes the two new tables before `messages` (child tables first, to keep rowcounts accurate). All SQL is parameterised and runs in the RLS session (`SET LOCAL ROLE authenticated` plus JWT claims), same as the existing methods.

Routes (`api/insights.py`, both behind `require_consent`):

- `GET /v1/insights` returns `{insights: [{key, topic, emotion, question, pi: {primary, jeffreys}, n_topic_days, evidence: [{day, snippet}]}], policy_version}`. It recomputes from stored evidence (no cached insight rows), so a correction takes effect immediately.
- `POST /v1/insights/{key}/correction` with body `{status: "rejected"}` upserts a correction. Keys are validated against configured topics and difficult emotions, else 422.
- `GET /v1/mood/trends` gains optional `trend` (`label`, `n`, `s`, `z`, `p`, `sen_slope`, `policy_version`); `window_days` and `points` are unchanged.

`POST /v1/chat` loads evidence (last 90 days, at most 2000 rows) and corrections through the repo, calls `respond(..., evidence_history=..., rejected_keys=..., mood_points=...)`, then stores the message, the analysis with `reasoning_trace`, and the new Evidence_Item. Any exception while loading evidence is caught, logged without content and the request continues with no insights. The client-sent `dismissed_insights` list is still honored and merged with stored corrections.

### Synthetic evaluation (`ml/eval/synthetic_history.py`, `ml/eval/synthetic_eval.py`)

Generator (`synthetic_history.py`, unchanged since task 10.1): seeded `random.Random`; each synthetic user has 60 to 90 days and 0 to 3 messages per day. Each topic appears in a message at a fixed rate. For an injected pair, a message that contains the injected topic is relabelled to the injected emotion with a configured probability; every other label comes from a base mix that does not depend on topic. Controls have no injected pair. Labels are set directly (no model, no LLM). Each message's emotion is drawn independently, so messages on the same day do not share a mood.

Runner (`synthetic_eval.py`): for each language and each unit (`day`, `message`), each user is scored once with `score_candidates`, using the shipped policy copied with that unit. `select_insights` then applies each multiplicity (`none`, `bonferroni`) and each pi_0 (the shipped value plus the grid 0.80, 0.90, 0.95, 0.99) to the cached candidates, so each Monte Carlo estimate runs at most once per user and unit. A test checks that this cached path equals one `detect_pattern_insights` call per (unit, multiplicity, pi_0).

Report: one section per language, never pooled. For each of the four combinations and each pi_0 it gives injected-pattern recall, the control false-insight rate and the injected-user false-insight rate, each as `x/n` with a Wilson 95% interval, and it marks the shipped combination and pi_0. The header gives the seed, policy version, real cohort sizes, Monte Carlo samples and generator settings. It also states that the generator draws emotions independently per message, so the evaluation cannot show the overconfidence that same-day mood dependence can cause in message-level posteriors. The report holds no timings or timestamps, so two runs with the same arguments produce byte-identical files.

CLI (run from `mindmate/backend`): `--n` (injected users and control users per language, each), `--seed`, `--out` and `--units` (default `day,message`). Task 10.5 picks `--n` so that one run takes under about 15 minutes. If that `n` is not 100, a run with `--units day --n 100` and `--out` under `D:\mm-dev\tmp\` re-creates the task 10.4 cohort for the reproduction check (Requirement 13.9). The check is expected to hold because 0.2.0 differs from 0.1.0 only in `version`, `unit` and `multiplicity`, and each Pi depends only on its counts, the sample count and the seed.

Output: `mindmate/docs/eval_reports/synthetic_patterns.md`, written only by an actual run, with the seed and policy version in the header. Synthetic data cannot measure real-user performance; the report says so.

## Data Models

New migration `supabase/migrations/20270101000000_phase_c_reasoning.sql` (name sorts after `20261227000000_analyses_provenance.sql`; the shared `conftest.py` applies all migrations by file name):

```sql
begin;

alter table public.analyses add column reasoning_trace jsonb;

create table public.evidence_items (
    id                 uuid primary key default gen_random_uuid(),
    user_id            uuid not null references auth.users (id) on delete cascade,
    message_id         uuid not null references public.messages (id) on delete cascade,
    day                date not null,
    language           text check (language in ('en', 'roman_ur')),
    topics             text[] not null default '{}',
    emotion_probs      jsonb,
    topic_cues_version text not null,
    model_version      text,
    created_at         timestamptz not null default now(),
    unique (message_id)
);
create index evidence_items_user_day on public.evidence_items (user_id, day);

create table public.insight_corrections (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null references auth.users (id) on delete cascade,
    insight_key text not null check (insight_key ~ '^[a-z_]+:[a-z_]+$'),
    status      text not null check (status in ('rejected')),
    created_at  timestamptz not null default now(),
    unique (user_id, insight_key)
);

alter table public.evidence_items      enable row level security;
alter table public.insight_corrections enable row level security;
-- four policies each (select, insert, update, delete) with auth.uid() = user_id,
-- written in the same form as the init migration.

commit;
```

The existing RLS check test (`test_migration_schema.py`) only lists init tables, so Task 3 adds the two new tables to a Phase C schema test and an RLS isolation test using the `pg_dsn` fixture.

Trace JSON (stored in `analyses.reasoning_trace`, no message text):

```json
{
  "rule_id": "confident_distress_reflects",
  "strategy": "reflect",
  "emotion_probs": {"joy": 0.02, "sadness": 0.7, "fear_anxiety": 0.15, "anger": 0.03, "neutral": 0.10},
  "patterns": [{"key": "study:fear_anxiety", "unit": "message", "n": 5, "k": 4, "n_i": 20, "k_i": 5,
                "topic_days": 4, "m": 3, "threshold": 0.0,
                "pi_primary": 0.0, "pi_jeffreys": 0.0, "surfaced": true}],
  "concern": {"ranking": [{"id": "academic_pressure", "mean": 0.0, "ci": [0.0, 0.0]}],
              "ambiguous": true, "total_days": 0},
  "trend": {"label": "not_enough_evidence", "n": 5, "s": 0, "z": 0.0, "p": 1.0, "sen_slope": 0.0},
  "evidence_ids": ["..."],
  "roman_ur_patterns_loaded": false,
  "regenerated": false,
  "versions": {"topic_cues": "...", "pattern_policy": "...", "concerns": "...", "alternatives": "...",
               "rule_table": "...", "thresholds": "...", "model": "...", "lexicon": "...", "validator": "..."}
}
```

The numeric values above are placeholders showing the shape; real traces hold computed values. Any version that cannot be loaded is the string `unavailable`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The reflection step merged overlapping criteria: 4.1, 4.2 and 4.9 became one Beta property; 4.5 to 4.8 became one gate property; 5.4 to 5.6 became one label property; 6.5, 6.6 and 6.9 became one Dirichlet property; 1.2 and 10.3 became one no-text property. Database behavior (RLS, cascade), file markers and endpoint status codes are example or integration tests, not properties.

### Property 1: Topic extraction is deterministic, sorted and word-bounded

For all texts, languages and valid topic cue sets, extracting topics twice returns the same sorted list, and a marker that occurs only inside a longer word (word characters on either side) is never matched.

**Validates: Requirements 1.8, 2.4**

### Property 2: Stored derived data never contains message text

For all user texts of at least 20 characters and all evidence items and reasoning traces built from them, the JSON serialization contains no 20-character substring of the text.

**Validates: Requirements 1.2, 10.3**

### Property 3: Beta posterior parameters and bounds

For all integers 0 <= k <= n and prior parameters a > 0, `beta_posterior(k, n, a)` equals (a + k, a + n − k), and its mean lies in [0, 1].

**Validates: Requirements 4.1, 4.2, 4.9**

### Property 4: Pi is reproducible and bounded

For all pairs of Beta parameters, sample count and seed, calling `prob_greater` twice returns the same value, and the value lies in [0, 1]. Swapping the two distributions with the same seed gives a value within the Monte Carlo tolerance of 1 − Pi.

**Validates: Requirements 4.3, 4.9**

### Property 5: Pattern gate matches the reference rule

For all generated evidence histories (including days with several messages and messages with several topics), policies (both units and both multiplicity settings) and rejected-key sets, `detect_pattern_insights` returns exactly the (topic, emotion) pairs for which a reference implementation of the policy rule holds (counts in the policy's unit, Topic_Day count, span, non-topic days, both Pi values against the corrected threshold computed from m before corrections, difficult emotion, key not rejected), and no returned insight has an emotion outside sadness, fear_anxiety and anger or a key in the rejected set.

**Validates: Requirements 4.5, 4.6, 4.7, 4.8, 4.12, 4.13, 4.14, 4.15, 4.16**

### Property 6: Mann-Kendall matches a brute-force reference

For all numeric series of length 2 to 40, `mann_kendall` returns S, Var(S), Z and p equal (within 1e-9) to a direct O(n²) implementation of the master plan formulas, and p lies in [0, 1].

**Validates: Requirements 5.1, 5.2**

### Property 7: Mann-Kendall symmetries

For all numeric series and constants c, reversing the series negates S and leaves Var(S) unchanged, and adding c to every value leaves S and Var(S) unchanged.

**Validates: Requirements 5.9, 5.10**

### Property 8: Trend label follows the policy

For all daily series and valid policies, the label is `not_enough_evidence` when n is below `mk_min_n`; otherwise it is `rising` if p < alpha and S > 0, `falling` if p < alpha and S < 0, and `not_enough_evidence` in every other case. Strictly increasing series with n >= `mk_min_n` are `rising` and strictly decreasing ones are `falling`.

**Validates: Requirements 5.4, 5.5, 5.6**

### Property 9: Sen slope of an arithmetic progression

For all start values, slopes m and lengths n >= 2, the Sen slope of `[s + m*i for i in range(n)]` equals m within 1e-9.

**Validates: Requirements 5.7**

### Property 10: Dirichlet posterior is a valid distribution

For all non-negative integer count vectors of length 2 to 10, the posterior means sum to 1 within 1e-9, each mean lies in [0, 1], ranking is sorted by mean descending with ties broken by concern id, and every credible interval satisfies 0 <= lo <= hi <= 1 and is reproducible for a fixed seed.

**Validates: Requirements 6.5, 6.6, 6.9**

### Property 11: Concern counting and ambiguity

For all evidence histories and ontologies, `concern_counts` equals a reference count of days on which a mapped topic occurred on a difficult Emotion_Day, and the Ambiguity_Flag is true exactly when the total is below `min_concern_days` or the top-two credible intervals overlap. When the flag is true, the frame's `allowed_claims` contains zero or at least two concerns, never exactly one.

**Validates: Requirements 6.4, 6.7, 6.8**

### Property 12: Presented concerns carry alternatives

For all concerns presented in a frame and both languages, the frame's `alternatives` is non-empty and contains only alternatives defined for that concern in that language.

**Validates: Requirements 6.10**

### Property 13: Alternatives loader accepts only 2 to 3 per language

For all generated alternatives files, the loader accepts the file if and only if every concern has between 2 and 3 alternatives in each language.

**Validates: Requirements 6.2**

### Property 14: Policy loader rejects out-of-range values

For all policy documents, `load_policy` returns a policy if and only if every value is in its allowed range (pi_0 in (0,1), minimum topic-days >= 1, minimum span >= 0, Mann-Kendall minimum n >= 4, alpha in (0,1), samples >= 1000, credible level in (0,1), `unit` in {day, message}, `multiplicity` in {none, bonferroni}); otherwise it returns `None`.

**Validates: Requirements 3.1, 4.11**

### Property 15: Decision table is backward compatible

For all emotions, confidences in [0, 1] and crisis flags, with the new input fields at their defaults, the decision table at version 0.2.0 returns the same strategy as a reference implementation of version 0.1.0.

**Validates: Requirements 7.2**

### Property 16: Decision table precedence

For all inputs, `crisis=True` yields `crisis_response`; with `crisis=False` and confidence below `threshold.clarify` the result is `clarify` regardless of pattern, concern and trend fields; with confidence at or above the threshold, `concern_available=True` and `concern_ambiguous=True`, the result is `clarify`.

**Validates: Requirements 7.5, 7.6, 7.7**

### Property 17: ReasoningFrame round trip and strictness

For all valid frames, serializing to JSON and parsing returns an equal frame. For all dictionaries with an extra key or a strategy outside `clarify`, `reflect`, `support`, parsing raises a validation error.

**Validates: Requirements 8.2, 8.7**

### Property 18: Observations are bounded

For all user texts and all `observation_max_chars` values, every observation in the built frame has length at most that maximum.

**Validates: Requirements 8.3**

### Property 19: The frame is the only source of psychology in the prompt

For all frames and all values of the legacy `strategy`, `emotion` and `evidence` arguments, `build_prompt(frame=frame, ...)` returns the same text regardless of the legacy values.

**Validates: Requirements 8.6**

### Property 20: Hard-rule patterns survive line breaks

For all violating phrases and all positions at which whitespace or a newline replaces a space, `validate_reply` still reports the violation.

**Validates: Requirements 9.1**

### Property 21: Grounding checks

For all frames and replies, `ungrounded_claim` is reported if and only if the reply contains a concern term not in `allowed_claims`; `missing_question` is reported if and only if `must_end_with_question` is true and the trimmed reply does not end with `?`; `missing_alternative` is reported if and only if `pattern_question` is set and the reply contains no alternative match term.

**Validates: Requirements 9.2, 9.3**

### Property 22: LLM call budget

For all scripted gateway outputs (valid, hard violation, grounding violation, repetition, error) over any two-call sequence, the orchestrator calls the gateway at most twice and returns either a validated reply or a template.

**Validates: Requirements 9.4, 9.5, 9.6**

### Property 23: Reasoning trace round trip

For all valid reasoning traces, JSON serialization then parsing returns an equal trace.

**Validates: Requirements 10.5**

### Property 24: Corrections are idempotent

For all keys and repeat counts n >= 1, posting the same correction n times leaves exactly one stored correction for that user and key (both repositories).

**Validates: Requirements 11.4**

### Property 25: Insights only on reflect or support

For all evidence histories and decisions, a non-empty `insights` list in the result occurs only when the strategy is `reflect` or `support`.

**Validates: Requirements 12.5**

### Property 26: Synthetic evaluation is reproducible and its intervals are valid

For all seeds and policies, running the generator and evaluator twice gives identical counts, and for all 0 <= x <= n with n >= 1, `wilson_interval(x, n)` satisfies 0 <= lo <= x/n <= hi <= 1.

**Validates: Requirements 13.2, 13.5**

## Error Handling

| Failure | Behavior |
|---|---|
| `pattern_topics.yaml`, `pattern_policy.yaml`, `concerns.yaml` or `alternatives.yaml` missing or invalid | Loader returns an empty or `None` result and logs the file name (never content). With evidence history given, `respond` answers through the Phase B prompt (no frame) with the Phase B decision inputs and no pattern insight: neither the Phase C detector nor the legacy `detect_patterns` runs (Requirement 12.2). The current message's evidence item is still built (no topics if the cue file failed). The trace has `pipeline: "phase_b_fallback"`, the failed version as `unavailable`, no patterns and no concern; the trend is `not_enough_evidence` when the policy failed. Chat still answers. |
| `reasoning_rules.yaml` has an unknown condition or strategy | `ValueError` naming the rule, raised when the engine loads (existing behavior, extended to new keys). |
| Evidence read fails (DB error) | Logged without content. `respond` runs with no evidence history (legacy path). The request does not fail. |
| Evidence write fails after the reply is generated | Logged. The reply and analysis are still stored; the missing evidence item only weakens later patterns. |
| LLM error or empty draft | Template fallback (existing). |
| Grounding violation | One regeneration with a stricter instruction; second failure gives the template. |
| Hard-rule violation | Template, no regeneration (existing). |
| Roman Urdu pattern file has an invalid regex | `ValueError` naming the pattern at load time; startup test catches it. Missing file is treated as empty and recorded as `roman_ur_patterns_loaded: false`. |
| Crisis message | Fixed response, no evidence, no frame, no LLM. Unchanged. |
| `POST /v1/insights/{key}/correction` with an unknown key | 422. |
| Missing or invalid token / no consent | 401 / 403 `consent_required` through existing dependencies. |
| Monte Carlo inputs with `n = 0` | The prior alone is used; the policy gate (minimum counts) blocks the insight. No division by zero. |
| `unit` or `multiplicity` missing from `pattern_policy.yaml`, or not an allowed value | The policy file is invalid, so the first row applies: no Pattern_Insight, trend `not_enough_evidence`, version `unavailable`. A 0.1.0 file has neither key and is rejected, not run with day counting and no correction. |
| No (topic, emotion) pair passes the spread gates (m = 0) | No candidate reaches the Pi gate, so the corrected threshold is never computed. No division by zero. |
| Mood series with all equal values | S = 0, Z = 0, p = 1, label `not_enough_evidence`. |
| Zero-variance Mann-Kendall (all ties) | Var = 0 is handled: Z = 0 and p = 1. |

Limitations stated openly: UTC days can split one user's evening across two days; keyword topic cues have low recall; emotion labels are noisy; days are not independent; the Roman Urdu cue list, concern labels and validator patterns are drafts until a human reviews them.

Limitations of the recurrence settings in `pattern-policy-0.2.0`:

- Message-level posteriors treat a user's messages as independent. Real users' messages on the same day often share a mood, so on real data the posteriors can be overconfident and Pi too high. The spread gates require the topic on several separate days, but they do not limit how much weight one busy day carries. The synthetic generator draws each message's emotion independently, so the evaluation cannot show this effect.
- `bonferroni` is an approximation: it treats Pi, a posterior probability of direction, like one minus a one-sided p-value, so no family-wise error guarantee follows. It is evaluated on synthetic data only.
- The corrected threshold approaches 1 as m grows (about 0.99944 for pi_0 0.99 and m = 18). Pi is a Monte Carlo fraction with step 1 / `mc_samples` (0.00005 at 20000 samples), and its standard error near such a threshold is about 0.0002, so decisions very close to the threshold depend on the fixed seed.

## Testing Strategy

Both unit and property tests are used. Property-based testing applies here because the statistics, gate, decision table, frame and validator are pure functions with large input spaces. It does not apply to RLS policies, migrations, file markers or HTTP status codes; those use example, schema and integration tests.

**Library:** `hypothesis` (pinned in the `dev` extra after Task 1 confirms the version). Each property test runs at least 100 examples (`@settings(max_examples=100, deadline=None)`) and carries a comment tag in the form `# Feature: phase-c-reasoning-engine, Property N: <title>`. Each property is implemented by exactly one test. Monte Carlo properties use a lower `mc_samples` fixture (2000) inside the test to keep runtime low, with tolerances stated in the test.

**Unit and example tests:**

- Hand-computed values: Mann-Kendall `[4,3,3,2,2,3,2]` gives S = −11, Var = 37, Z ≈ −1.64, p ≈ 0.10; Beta(5,2) mean 0.714 and Beta(6,16) mean 0.273; the P ≈ 0.99 figure is computed and recorded, or marked UNVERIFIED.
- Config smoke tests: every Phase C config file has `version`; content files carry `PENDING HUMAN REVIEW` while `reviewed_by` is empty; the denylist fixture (`tests/fixtures/condition_denylist.txt`, a short list of condition names, authored by the implementer from general knowledge, not crisis content) finds no match in labels, alternatives or templates.
- Static: `test_safety_no_llm_import.py` still passes; a new test asserts `app/validator` and `app/reasoning` import nothing from `app.llm`.
- Migration: SQL parses with `sqlglot`; both new tables enable RLS and define four policies; `analyses.reasoning_trace` is nullable.
- RLS integration with the `pg_dsn` fixture: two users cannot read, update or delete each other's evidence items or corrections; deleting a message cascades to its evidence item; `delete_all` removes new-table rows and counts them.
- API tests with `TestClient` and the in-memory repository (`consented_dev_user` fixture): insights shape, correction suppresses the insight in both `/v1/insights` and `/v1/chat`, 401, 403, 422, mood trend fields.
- Orchestrator tests with a fake gateway: crisis path never calls the gateway and creates no evidence; ambiguity routes to `clarify`; regeneration at most once; Phase B behavior unchanged when no evidence is passed.
- Recurrence settings (task 5.5): a fixture captured from the 0.1.0 detector before the change checks that `day` + `none` reproduces it field by field; hand-made histories with several messages per day check message counts, m, the corrected threshold and the Jeffreys gate at that threshold.
- Synthetic evaluation: a small-seed run in the test suite checks determinism, report structure and the four unit and multiplicity combinations, and that the cached path equals `detect_pattern_insights` for each combination. The real report in `docs/eval_reports/synthetic_patterns.md` is written by running the script, never by hand.

**Verification commands** (from `D:\MindMate FYP Project\mindmate\backend`, no servers, no network, no real LLM):

```powershell
$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:PIP_CACHE_DIR='D:\mm-dev\pip-cache'; $env:PYTHONDONTWRITEBYTECODE='1'
.\.venv\Scripts\python.exe -m pytest tests -q --basetemp=D:\mm-dev\pytest-tmp
.\.venv\Scripts\python.exe -m ruff check --no-cache .
```

The orchestrator commits; tasks do not.
