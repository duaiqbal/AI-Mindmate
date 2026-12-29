# Requirements Document

## Introduction

Phase C adds the Psychological Reasoning Engine stages S2 to S5 from `mindmate/docs/MINDMATE_MASTER_PLAN.md` section 6, plus the typed ReasoningFrame, validator extensions, a stored reasoning trace, user-facing insight endpoints and a synthetic-history evaluation. Phase B (auth, RLS Postgres, consent, persistence) is done and is the foundation.

Today the backend has a single-conversation pattern detector (`app/longitudinal/patterns.py`, a count of at least two turns), a four-rule decision table (`config/reasoning_rules.yaml`, version `reasoning-rules-0.1.0`), per-day average mood (`app/longitudinal/trend.py`) and a regex output validator. Phase C replaces count-based heuristics with evidence stored per message, Beta-Binomial recurrence, Mann-Kendall trend and a Dirichlet concern ranking, all driven by versioned config.

Product rules that bind every requirement: MindMate never diagnoses, never gives medication or treatment advice, never states a cause the user did not state, and offers insights only as hedged, evidence-backed, user-correctable questions. The safety layer stays independent of the LLM layer. The frontend is out of scope for this spec.

Content boundary: topic cues, the concern ontology, alternative explanations and Roman Urdu validator patterns are human-reviewed content. This spec delivers loaders, schemas, tests and clearly marked drafts only.

## Glossary

- **Reasoning_Engine**: The backend component set under `app/reasoning` and `app/longitudinal` that implements stages S2 to S5.
- **Evidence_Item**: One stored record per user message holding topics, calibrated emotion distribution, day, language and message id. It holds no message text.
- **Evidence_Store**: The `evidence_items` table with Row Level Security, plus its in-memory counterpart.
- **Topic_Cues**: The versioned YAML file (`config/pattern_topics.yaml`) mapping everyday topics to marker words per language.
- **Topic_Day**: A calendar day (UTC) on which at least one Evidence_Item of the user contains a given topic.
- **Non_Topic_Day**: A calendar day (UTC) on which the user has at least one Evidence_Item and no Evidence_Item of the user contains the given topic.
- **Emotion_Day**: A calendar day on which at least one Evidence_Item has a top emotion equal to a given emotion with calibrated confidence at or above `threshold.clarify`.
- **Topic_Message**: An Evidence_Item of the user whose topics contain the given topic.
- **Non_Topic_Message**: An Evidence_Item of the user whose topics do not contain the given topic.
- **Emotion_Message**: An Evidence_Item whose top emotion equals a given emotion with calibrated confidence at or above `threshold.clarify`. An Evidence_Item with a null emotion distribution is never an Emotion_Message.
- **Counting_Unit**: The Pattern_Policy `unit` setting, `day` or `message`, which selects the records the Recurrence_Posterior counts (Requirement 4, criteria 12 and 13).
- **Topic_Unit**: A record counted on the topic side of the Recurrence_Posterior: a Topic_Day or a Topic_Message, as selected by the Counting_Unit.
- **Non_Topic_Unit**: A record counted on the non-topic side of the Recurrence_Posterior: a Non_Topic_Day or a Non_Topic_Message, as selected by the Counting_Unit.
- **Emotion_Unit**: A Topic_Unit or Non_Topic_Unit that counts as showing a given emotion: an Emotion_Day or an Emotion_Message, as selected by the Counting_Unit.
- **Recurrence_Posterior**: For an emotion and a topic, the Beta posterior of the emotion rate among Topic_Units (theta_t) and among Non_Topic_Units (theta_i).
- **Pi**: P(theta_t > theta_i | data), computed by Monte Carlo with a fixed seed.
- **Spread_Gates**: The conditions of Requirement 4 criterion 5 that do not involve Pi: the Topic_Day count, the span between the first and last Topic_Day, and the number of distinct days holding a Non_Topic_Unit.
- **Candidate_Pair**: A (topic, emotion) pair of one user, with the emotion one of sadness, fear_anxiety or anger, whose topic passes the Spread_Gates.
- **m**: The number of Candidate_Pairs of one user (Requirement 4, criterion 14).
- **Multiplicity_Setting**: The Pattern_Policy `multiplicity` setting, `none` or `bonferroni`, which selects the Corrected_Threshold (Requirement 4, criteria 15 and 16).
- **Corrected_Threshold**: The value that Pi (primary) and Pi (Jeffreys) must reach for a Pattern_Insight.
- **Pattern_Policy**: The versioned file `config/pattern_policy.yaml` holding pi_0, minimum topic-day count, minimum span in days, minimum non-topic days, Counting_Unit, Multiplicity_Setting, Mann-Kendall minimum n and alpha, Monte Carlo sample count, seed, credible level and prior parameters.
- **Pattern_Insight**: A recurrence finding that passes the Pattern_Policy and is shown to the user as a hedged question with evidence.
- **Mann_Kendall_Test**: The tie-corrected Mann-Kendall trend test with continuity correction, as defined in master plan section 6.
- **Sen_Slope**: The median of pairwise slopes of a daily series.
- **Trend_Label**: One of `rising`, `falling` or `not_enough_evidence`.
- **Concern_Ontology**: The closed, non-clinical list of concerns in `config/concerns.yaml`, each mapped to topics.
- **Alternatives_File**: `config/alternatives.yaml`, holding 2 to 3 alternative explanations per concern, per language.
- **Concern_Posterior**: The Dirichlet(1 + N) posterior over concerns, where N counts concern-days.
- **Ambiguity_Flag**: A boolean that is true when the top two concerns have overlapping credible intervals or the total concern-day count is below the policy minimum.
- **Decision_Table**: `config/reasoning_rules.yaml` evaluated by `ReasoningEngine`.
- **ReasoningFrame**: The typed Pydantic object that is the only psychology content passed to the LLM.
- **Reasoning_Trace**: The JSON stored in `analyses.reasoning_trace` recording rule id, probabilities, posteriors, evidence ids and versions for one analysis.
- **Output_Validator**: The package `app/validator`, which checks a drafted reply before it is shown.
- **Grounding_Check**: The Output_Validator check that concern terms in a reply appear in the frame's allowed claims.
- **Insight_API**: The FastAPI routes that list insights and record corrections.
- **Insight_Correction**: A stored record that the user said an insight is not right, which suppresses that insight key.
- **Synthetic_Evaluator**: The generator and script that measure injected-pattern recall and false-insight rate on seeded synthetic users.
- **Consent_Gate**: The `require_consent` dependency that returns 403 `consent_required` without active `data_processing` consent.
- **PENDING_HUMAN_REVIEW**: A marker at the top of a content file meaning no human has reviewed it.

## Requirements

### Requirement 1: Stored evidence per message (S2)

**User Story:** As a user, I want MindMate to remember which topics and feelings came up on which days, so that later observations rest on my own history.

#### Acceptance Criteria

1. WHEN a non-crisis user message is processed, THE Evidence_Store SHALL persist one Evidence_Item containing user id, message id, UTC day, language, topic keys, the calibrated 5-label emotion distribution, the Topic_Cues version and the emotion model version.
2. THE Evidence_Item SHALL NOT contain the message text.
3. WHEN a user message is classified as crisis, THE Reasoning_Engine SHALL NOT create an Evidence_Item for that message.
4. WHEN no emotion model is available for the message language, THE Reasoning_Engine SHALL persist an Evidence_Item with a null emotion distribution and the detected topics.
5. THE Evidence_Store SHALL enforce Row Level Security so that a user can select, insert, update and delete only rows whose user id equals the authenticated user id.
6. THE Evidence_Store SHALL delete an Evidence_Item when its message or its user is deleted.
7. WHEN a user exports or deletes all data, THE Repository SHALL include the Evidence_Items and Insight_Corrections of that user.
8. FOR ALL message texts and topic cue files, extracting topics from the same text twice SHALL return the same topic keys (determinism).

### Requirement 2: Topic cue configuration

**User Story:** As a reviewer, I want topic cues in a versioned file with a clear review status, so that nobody mistakes drafts for reviewed content.

#### Acceptance Criteria

1. THE Topic_Cues loader SHALL validate the file schema (version string, per-topic labels and markers for `en` and `roman_ur`) and return the version string.
2. IF the Topic_Cues file is missing or fails schema validation, THEN THE Reasoning_Engine SHALL produce Evidence_Items with no topics and log the failure.
3. THE Topic_Cues file SHALL begin with a `PENDING HUMAN REVIEW` comment until a named reviewer is recorded in a `reviewed_by` field.
4. WHEN a marker occurs inside a longer word, THE Reasoning_Engine SHALL NOT count the marker as a topic match.

### Requirement 3: Pattern policy configuration

**User Story:** As the project owner, I want every statistical threshold in config with a version, so that decisions are auditable and tunable without code changes.

#### Acceptance Criteria

1. THE Pattern_Policy loader SHALL validate that pi_0 is in (0, 1), the minimum topic-day count is at least 1, the minimum span is at least 0, the Mann-Kendall minimum n is at least 4, alpha is in (0, 1), the sample count is at least 1000 and the credible level is in (0, 1).
2. IF the Pattern_Policy file is missing or invalid, THEN THE Reasoning_Engine SHALL surface no Pattern_Insight and report Trend_Label `not_enough_evidence`.
3. THE Pattern_Policy file SHALL ship with pi_0 = 0.90, minimum topic-days = 3, minimum span = 14 days, Mann-Kendall minimum n = 7 and alpha = 0.05, each marked as a placeholder awaiting owner and supervisor approval.

### Requirement 4: Recurrence posterior (S3)

**User Story:** As a user, I want an observation about a recurring link between a topic and a feeling only when the evidence supports it, so that I am not told things from one bad week.

#### Acceptance Criteria

1. WHEN k of the n Topic_Units of a topic are Emotion_Units for an emotion and a prior parameter a is given, THE Reasoning_Engine SHALL compute theta_t as Beta(a + k, a + n - k).
2. WHEN k_i of the n_i Non_Topic_Units of that topic are Emotion_Units for the emotion, THE Reasoning_Engine SHALL compute theta_i as Beta(a + k_i, a + n_i - k_i).
3. THE Reasoning_Engine SHALL compute Pi by Monte Carlo using the policy sample count and the policy seed, so that identical inputs return identical Pi.
4. THE Reasoning_Engine SHALL compute Pi with a = 1 (primary) and with a = 0.5 (Jeffreys) and record both in the Reasoning_Trace.
5. WHEN the Topic_Day count >= minimum topic-days, the span between the first and last Topic_Day >= minimum span, the number of distinct days holding a Non_Topic_Unit >= minimum non-topic days, Pi (primary) >= the Corrected_Threshold and Pi (Jeffreys) >= the Corrected_Threshold, THE Reasoning_Engine SHALL create a Pattern_Insight for that emotion and topic.
6. IF any condition in criterion 5 is not met, THEN THE Reasoning_Engine SHALL create no Pattern_Insight for that emotion and topic.
7. THE Reasoning_Engine SHALL consider only the emotions sadness, fear_anxiety and anger for Pattern_Insights.
8. WHEN an Insight_Correction exists for an insight key, THE Reasoning_Engine SHALL create no Pattern_Insight with that key.
9. FOR ALL valid counts and prior parameters, every posterior mean SHALL lie in [0, 1] and Pi SHALL lie in [0, 1].
10. WHERE the hand-derived example inputs for Beta(5,2) and Beta(6,16) from the master plan are re-derived, THE unit tests SHALL reproduce means 0.714 and 0.273; IF the example inputs cannot be re-derived, THEN THE tests SHALL mark that example UNVERIFIED instead of fitting numbers.
11. THE Pattern_Policy loader SHALL validate that the Counting_Unit is `day` or `message` and that the Multiplicity_Setting is `none` or `bonferroni`.
12. WHILE the Counting_Unit is `day`, THE Reasoning_Engine SHALL count Topic_Days as Topic_Units, Non_Topic_Days as Non_Topic_Units and Emotion_Days as Emotion_Units.
13. WHILE the Counting_Unit is `message`, THE Reasoning_Engine SHALL count Topic_Messages as Topic_Units, Non_Topic_Messages as Non_Topic_Units and Emotion_Messages as Emotion_Units.
14. THE Reasoning_Engine SHALL compute m for a user as the number of that user's Candidate_Pairs, including pairs whose insight key has an Insight_Correction.
15. WHILE the Multiplicity_Setting is `none`, THE Reasoning_Engine SHALL use pi_0 as the Corrected_Threshold.
16. WHILE the Multiplicity_Setting is `bonferroni`, THE Reasoning_Engine SHALL use 1 - (1 - pi_0) / m as the Corrected_Threshold for the primary and the Jeffreys Pi alike.
17. WHERE the Pattern_Policy sets the Counting_Unit to `day` and the Multiplicity_Setting to `none`, THE Reasoning_Engine SHALL return the same Pattern_Insights, counts, Pi values, evidence ids and questions as the `pattern-policy-0.1.0` detector for the same evidence and the same other policy values.
18. THE shipped Pattern_Policy file SHALL have version `pattern-policy-0.2.0`, Counting_Unit `message` and Multiplicity_Setting `bonferroni`, with every other value equal to its `pattern-policy-0.1.0` value.
19. WHEN a Pattern_Insight is created, THE Reasoning_Engine SHALL record the Counting_Unit, the Topic_Day count, m and the Corrected_Threshold on the Pattern_Insight and in the Reasoning_Trace.

### Requirement 5: Mood trend (S3)

**User Story:** As a user, I want to be told about a mood trend only when it is statistically supported, so that normal ups and downs are not over-read.

#### Acceptance Criteria

1. THE Reasoning_Engine SHALL compute the Mann_Kendall_Test statistic S as the sum over all pairs i < j of sgn(x_j - x_i).
2. THE Reasoning_Engine SHALL compute Var(S) with the tie correction [n(n-1)(2n+5) - sum t(t-1)(2t+5)] / 18 and Z with continuity correction ((S-1)/sqrt(Var) for S > 0, (S+1)/sqrt(Var) for S < 0, 0 for S = 0), and the two-sided p-value from the standard normal distribution.
3. WHEN the daily series is [4,3,3,2,2,3,2], THE Reasoning_Engine SHALL return S = -11, Var = 37, Z approximately -1.64 and p approximately 0.10.
4. WHEN the number of daily values is below the policy minimum n, THE Reasoning_Engine SHALL return Trend_Label `not_enough_evidence`.
5. WHEN the number of daily values meets the minimum and p < alpha, THE Reasoning_Engine SHALL return `rising` for S > 0 and `falling` for S < 0.
6. WHEN the number of daily values meets the minimum and p >= alpha, THE Reasoning_Engine SHALL return `not_enough_evidence`.
7. WHEN a trend is computed, THE Reasoning_Engine SHALL also return the Sen_Slope, n, S, Z and p.
8. THE EWMA smoothing SHALL remain available for display only and SHALL NOT feed the Trend_Label.
9. FOR ALL series, reversing the series order SHALL negate S and leave Var unchanged (antisymmetry).
10. FOR ALL series, adding a constant to every value SHALL leave S and Var unchanged.

### Requirement 6: Concern formulation (S4)

**User Story:** As a user, I want any theme that MindMate suggests to be non-clinical, shown with alternatives, and left open when the data is thin.

#### Acceptance Criteria

1. THE Concern_Ontology loader SHALL validate that every concern has an id, labels in `en` and `roman_ur`, at least one topic key present in Topic_Cues, and a version string.
2. THE Alternatives_File loader SHALL validate that every concern in the Concern_Ontology has 2 to 3 alternative explanations per language and SHALL reject a file in which a concern has fewer than 2 or more than 3.
3. THE Concern_Ontology and Alternatives_File SHALL contain no condition names, diagnostic terms or vulnerability labels, and a test SHALL check each label and alternative against a denylist of such terms held in a test fixture.
4. THE Reasoning_Engine SHALL count N_c as the number of days on which a topic mapped to concern c occurred on an Emotion_Day for sadness, fear_anxiety or anger.
5. THE Reasoning_Engine SHALL compute the Concern_Posterior as Dirichlet(1 + N) and rank concerns by posterior mean.
6. THE Reasoning_Engine SHALL compute credible intervals at the policy credible level for each concern using the policy seed.
7. WHEN the credible intervals of the top two concerns overlap, or the sum of N_c is below the policy minimum concern-days, THE Reasoning_Engine SHALL set the Ambiguity_Flag to true.
8. WHILE the Ambiguity_Flag is true, THE Reasoning_Engine SHALL present the top two concerns together, select the clarify strategy or present no concern, and SHALL NOT present a single concern as the answer.
9. FOR ALL count vectors, the posterior means SHALL sum to 1 within 1e-9 and each SHALL lie in [0, 1].
10. WHEN a concern is presented, THE ReasoningFrame SHALL include its alternatives in the user's language.

### Requirement 7: Strategy selection (S5)

**User Story:** As a maintainer, I want strategy selection to stay in the YAML decision table, so that logic is data and auditable.

#### Acceptance Criteria

1. THE Decision_Table SHALL accept the additional conditions `pattern_available`, `concern_ambiguous` and `trend_in`, in addition to the existing `crisis`, `confidence_below` and `emotion_in`.
2. THE ReasoningInput SHALL default the new fields to values that reproduce the behavior of Decision_Table version `reasoning-rules-0.1.0` for every existing test input.
3. WHEN the Decision_Table file contains an unknown condition key or an unknown strategy, THE ReasoningEngine SHALL raise an error at load or decision time and name the rule.
4. THE Decision_Table version string SHALL be incremented when rules change and SHALL be recorded in the Reasoning_Trace.
5. WHEN the crisis condition is true, THE Decision_Table SHALL select `crisis_response` regardless of every other input.
6. WHEN confidence is below `threshold.clarify`, THE Decision_Table SHALL select `clarify` before any pattern, concern or trend rule is considered.
7. WHILE `concern_ambiguous` is true and a concern is available, THE Decision_Table SHALL select `clarify`.

### Requirement 8: ReasoningFrame

**User Story:** As a maintainer, I want one typed object to carry all psychology to the LLM, so that nothing else can leak into the prompt.

#### Acceptance Criteria

1. THE ReasoningFrame SHALL be a Pydantic model with fields strategy, language, band, observations, possible_feelings, pattern_question, evidence_ids, alternatives, allowed_claims and must_end_with_question.
2. THE ReasoningFrame SHALL reject unknown fields and strategies outside the Decision_Table strategy set.
3. THE ReasoningFrame observations SHALL contain only the user's own words, truncated to a configured maximum length.
4. THE ReasoningFrame possible_feelings SHALL be labelled unconfirmed in the prompt.
5. WHEN no Pattern_Insight exists, THE ReasoningFrame pattern_question SHALL be null and alternatives SHALL be empty.
6. WHEN a ReasoningFrame is supplied, THE `build_prompt` function SHALL take emotion, possible feelings, pattern and strategy from the frame and from no other psychology argument.
7. THE ReasoningFrame SHALL serialize to JSON and parse back to an equal object (round trip).
8. THE prompt SHALL pass through the existing PII masking in the LLM gateway before leaving the process.
9. WHEN strategy is `crisis_response`, THE Reasoning_Engine SHALL NOT build a ReasoningFrame or call the LLM.

### Requirement 9: Validator extensions

**User Story:** As a maintainer, I want the validator to catch ungrounded claims and incomplete reflections, so that replies stay inside what the evidence supports.

#### Acceptance Criteria

1. THE Output_Validator SHALL compile all rule patterns with the DOTALL flag so that violations spanning line breaks are detected.
2. WHEN a reply contains a concern term that is not in the frame's allowed_claims, THE Output_Validator SHALL report violation `ungrounded_claim`.
3. WHILE a Pattern_Insight is offered in the frame, THE Output_Validator SHALL report violation `missing_question` for a reply that does not end with a question mark, and violation `missing_alternative` for a reply that contains no term from the frame's alternatives.
4. IF the first draft fails the Grounding_Check, THEN THE Orchestrator SHALL regenerate once with a stricter instruction that names the violated requirement.
5. IF the regenerated draft fails validation, or the LLM is unavailable, THEN THE Orchestrator SHALL return the language-matched template fallback.
6. THE Orchestrator SHALL call the LLM at most twice per user message, counting the existing repetition retry in the same budget.
7. WHEN the draft violates a diagnosis, medication or unstated-cause rule, THE Orchestrator SHALL return the template fallback without regeneration, as it does today.
8. THE Roman Urdu validator pattern file SHALL have a schema, a loader and tests using fixtures, SHALL ship with empty pattern lists and a `PENDING HUMAN REVIEW` marker, and SHALL record `roman_ur_patterns_loaded` false in the Reasoning_Trace while the lists are empty.
9. IF the Roman Urdu pattern file contains an invalid regular expression, THEN THE loader SHALL raise an error naming the pattern.
10. THE Output_Validator SHALL NOT import from `app.llm`.

### Requirement 10: Reasoning trace

**User Story:** As a researcher, I want each analysis to record how the decision was made, so that results are reproducible.

#### Acceptance Criteria

1. THE `analyses` table SHALL gain a nullable `reasoning_trace jsonb` column through a new migration that leaves existing RLS policies unchanged.
2. WHEN a non-crisis analysis is stored, THE Repository SHALL store a Reasoning_Trace with rule id, strategy, emotion probabilities, Pi values (both priors), Concern_Posterior, Ambiguity_Flag, Trend_Label with statistics, evidence ids, and the versions of Topic_Cues, Pattern_Policy, Concern_Ontology, Alternatives_File, Decision_Table, thresholds, emotion model, lexicon and validator.
3. THE Reasoning_Trace SHALL NOT contain message text.
4. WHEN any versioned config is missing or invalid, THE Reasoning_Trace SHALL record that config version as `unavailable`.
5. FOR ALL Reasoning_Trace objects, JSON serialization then parsing SHALL return an equal object (round trip).
6. THE export-all function SHALL include `reasoning_trace` in each analysis.

### Requirement 11: Insight API and corrections

**User Story:** As a user, I want to see what MindMate noticed, with my own words as proof, and to say that it is wrong.

#### Acceptance Criteria

1. WHEN an authenticated, consenting user requests `GET /v1/insights`, THE Insight_API SHALL return the current Pattern_Insights, each with key, hedged question, topic label, emotion, Pi values, and evidence entries showing the user's own message snippet and day.
2. WHEN an authenticated, consenting user posts `POST /v1/insights/{key}/correction` with status `rejected`, THE Insight_API SHALL store an Insight_Correction and return 200.
3. WHILE an Insight_Correction exists for a key, THE Insight_API and the chat pipeline SHALL NOT return an insight with that key.
4. WHEN the same correction is posted twice, THE Insight_API SHALL leave exactly one stored Insight_Correction for that user and key (idempotent).
5. IF the key does not match a known topic and emotion from configuration, THEN THE Insight_API SHALL return 422.
6. IF the request carries no valid token, THEN THE Insight_API SHALL return 401; IF consent is missing or revoked, THEN THE Insight_API SHALL return 403 `consent_required`.
7. THE Insight_Correction table SHALL have Row Level Security so that a user can read and write only their own rows, and SHALL cascade from the user.
8. WHERE a request reads another user's evidence or corrections, THE Insight_API SHALL return only the requesting user's data.
9. WHEN a user posts a correction, THE Insight_API SHALL accept it without requiring a reason.
10. WHEN `GET /v1/mood/trends` is requested, THE API SHALL return the Trend_Label and statistics from Requirement 5 in additional optional response fields, and SHALL keep the existing `window_days` and `points` fields unchanged.

### Requirement 12: Chat pipeline integration

**User Story:** As a user, I want the chat to use my stored history safely, so that observations are consistent with the Insights page.

#### Acceptance Criteria

1. WHEN the chat endpoint handles a message, THE chat route SHALL load the user's Evidence_Items and Insight_Corrections through the Consent_Gate and pass them to `respond`.
2. WHEN evidence history is provided, THE `respond` function SHALL use the Phase C pipeline and SHALL NOT call the legacy `detect_patterns`.
3. WHEN no evidence history is provided, THE `respond` function SHALL behave as before Phase C (backward compatible).
4. THE ChatResult SHALL carry the ReasoningFrame summary and the Reasoning_Trace, and the chat route SHALL store the trace with the analysis.
5. THE Reasoning_Engine SHALL offer a Pattern_Insight only when the strategy is `reflect` or `support`.
6. IF loading the evidence fails, THEN THE chat route SHALL answer without insights and SHALL NOT fail the request.
7. THE `app/safety` package SHALL NOT import from `app/llm`, and the existing test that enforces this SHALL continue to pass.

### Requirement 13: Synthetic-history evaluation

**User Story:** As the project owner, I want measured recall and false-insight rates on synthetic users, so that thresholds are chosen with evidence.

#### Acceptance Criteria

1. THE Synthetic_Evaluator SHALL generate synthetic users from a fixed seed with injected topic-emotion patterns and with no-pattern controls.
2. THE Synthetic_Evaluator SHALL report injected-pattern recall and false-insight rate, each with a sample size and a 95% Wilson confidence interval.
3. THE Synthetic_Evaluator SHALL report results per language (`en`, `roman_ur`) and SHALL NOT pool languages into one headline number.
4. THE Synthetic_Evaluator SHALL report results at the shipped Pattern_Policy values and for a sensitivity grid of pi_0 values.
5. WHEN the script runs twice with the same seed and policy, THE report numbers SHALL be identical.
6. THE report written to `docs/eval_reports/` SHALL contain only numbers from an actual run and SHALL state that the data is synthetic and that real-user performance is unmeasured.
7. WHERE a synthetic user is generated, THE generator SHALL set emotion labels directly and SHALL NOT call the emotion model or the LLM.
8. THE Synthetic_Evaluator SHALL report, per language, recall and both false-insight rates (control users and injected users) for each of the four combinations of Counting_Unit (`day`, `message`) and Multiplicity_Setting (`none`, `bonferroni`), at the shipped pi_0 and at every pi_0 of the sensitivity grid.
9. WHEN the Synthetic_Evaluator runs Counting_Unit `day` with Multiplicity_Setting `none` at seed 20260101, the shipped Monte Carlo settings and 100 injected and 100 control users per language, THE Synthetic_Evaluator SHALL reproduce the committed task 10.4 numbers, including recall 100/100 in both languages and control false insights 96/100 (`en`) and 95/100 (`roman_ur`) at pi_0 0.90.

### Requirement 14: Non-diagnostic and content guardrails

**User Story:** As the product owner, I want automated checks that the new content and code respect the product rules.

#### Acceptance Criteria

1. THE test suite SHALL fail if any file under `config/` added by Phase C lacks a `version` field.
2. THE test suite SHALL fail if any content file added by Phase C lacks a `PENDING HUMAN REVIEW` marker while its `reviewed_by` field is empty.
3. THE test suite SHALL fail if any user-facing template string in Phase C code or config contains a term from the condition denylist fixture.
4. THE Phase C work SHALL NOT add crisis lexicon entries, crisis test items, phone numbers, URLs or helpline names.
5. WHEN a pytest run completes, THE ruff check SHALL report no violations.

### Requirement 15: Guardrails and documentation currency

**User Story:** As the project owner, I want the import boundary, the review markers and the defense documents to stay correct after the final checkpoint, so that the safety separation, the human-review rule and the claims I make to examiners can be trusted.

#### Acceptance Criteria

1. THE test suite SHALL scan `app/safety`, `app/validator` and `app/reasoning` with the `ast` module and fail when any import statement, absolute or relative (`import app.llm`, `from app.llm import ...`, `from app import llm`, `from ..llm import ...`, `from .. import llm`), touches the `llm` package, and THE test suite SHALL show that the scan catches a violating fixture for each of these five import forms.
2. WHILE a config file contains Roman Urdu content written by the project and records no named reviewer, THE config file SHALL carry a `PENDING HUMAN REVIEW` marker, and the content list checked by `test_content_guardrails.py` SHALL include `config/emotion_taxonomy.yaml` (its Roman Urdu marker words currently have no marker).
3. THE defense documents and the master plan SHALL describe the code as it is after Phase C (routes, tables, versions, test counts from a fresh run, the evaluation results with their limits, and the completion estimate with its arithmetic), and SHALL mark anything unconfirmed as UNVERIFIED.
