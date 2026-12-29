# 0006 - Reasoning engine stages S2 to S5 (Phase C)

## Status and date

Accepted for implementation (system clock date to be filled when committed). Spec: `.kiro/specs/phase-c-reasoning-engine/`.

## Context

Phase B gave the backend auth, RLS-enforced Postgres, consent and persistence. Before Phase C, the pattern detector counted turns in one conversation, the decision table had four rules (`reasoning-rules-0.1.0`), and the mood trend was a per-day average. Phase C adds stored evidence, a Beta-Binomial recurrence test, a Mann-Kendall trend test, a Dirichlet concern ranking, a typed `ReasoningFrame`, validator grounding checks and a stored reasoning trace.

## Decisions

1. **Standard-library statistics only.** `random.Random(seed)`, `math.erf` and `statistics.median` cover Beta sampling, the normal CDF and Sen slope. `numpy` and `scipy` are not core dependencies. Sample sizes are small. No new runtime dependency.
2. **UTC calendar day.** An evidence "day" is the UTC date of the message. Limitation: `profiles` has no timezone column, so a user's evening can fall on the next UTC day and one local day can be split in two. Local-time days would need a timezone field. The effect on pattern results is not measured.
3. **Design assumptions awaiting owner confirmation.**
   - `min_non_topic_days` (default 3): the master plan does not specify it. Without it the comparison rate on non-topic days would rest on almost no data.
   - `require_prior_robust` (default true): a pattern must reach the threshold under both the primary prior (a = 1) and the Jeffreys prior (a = 0.5). The threshold is `pi_0` under `multiplicity: none` and the corrected threshold under `multiplicity: bonferroni`, the shipped setting since `pattern-policy-0.2.0` (see "Recurrence counting unit and multiplicity correction" below).
4. **Placeholder policy values.** `config/pattern_policy.yaml` ships `pi_0` 0.90, 3 topic-days, 14-day span, Mann-Kendall minimum n 7 and alpha 0.05. These are placeholders awaiting owner and supervisor confirmation and are not tuned on data. The shipped file is `pattern-policy-0.2.0`. It keeps these values from 0.1.0 and adds the settings `unit: message` and `multiplicity: bonferroni` (see "Recurrence counting unit and multiplicity correction" below).
5. **Mood direction.** A higher mood value means a better mood, so a rising Mann-Kendall trend means improving mood. Checked in task 9.7. `backend/app/api/schemas.py` (`MoodCreate.mood`, described as "1 (very low) .. 5 (very good)") is the only place that states the direction. `frontend/src/mood/MoodScreen.tsx` offers the buttons 1 to 5 in ascending order with digits only. `frontend/src/dashboard/DashboardScreen.tsx` plots `average_mood` on a y-axis from 1 to 5 that is not reversed. The `mood_logs` table (`supabase/migrations/20250101000000_init_schema.sql`) only checks `mood between 1 and 5`. Nothing contradicts the schema. The label appears only in the `trend` object of `GET /v1/mood/trends` and in the reasoning trace; no user-facing wording is built from it yet. Limit: the mood screen does not label the ends of the scale. If wording such as "your mood is improving" is added, label the ends in the UI first.
6. **Content files are PENDING HUMAN REVIEW.** Topic cues, the concern ontology and alternatives start with a `PENDING HUMAN REVIEW` header and an empty `reviewed_by`. Drafts are not presented as reviewed. No crisis content, phone numbers, URLs or helpline names are added.
7. **Roman Urdu validator patterns ship empty.** The schema, loader and tests exist, the lists are empty and the file is marked `PENDING HUMAN REVIEW`. The trace records `roman_ur_patterns_loaded: false` while they are empty. Until a human authors patterns, Roman Urdu drafts get only the English hard-rule patterns, the frame grounding and the question check.
8. **Property tests deferred; `hypothesis` not added.** The owner chose to run only the core tasks, so every property-test sub-task (marked `*` in `tasks.md`) is deferred. Adding `hypothesis` now would leave an unused dependency. If those tasks are run later, `hypothesis` will be added to the `dev` extra with an exact pin whose version is confirmed on PyPI at that time, with the one-line reason "property-based tests for the statistics and validator". Until then the unit and example tests inside each implementation task carry the coverage.

## Dependencies

None added by task 1.1.

## Risks

- Placeholder thresholds can surface too many or too few insights. The synthetic evaluation (task 10, first cut-line candidate) measures this only on synthetic data.
- Keyword topic cues have low recall, and emotion labels are noisy, so patterns will miss real recurrences.
- Days are not independent, and neither are messages on the same day. The Beta-Binomial model ignores both. For the message-level comparison shipped in `pattern-policy-0.2.0` this can make the posteriors overconfident (see "Recurrence counting unit and multiplicity correction" below).
- Deferred property tests leave input-space edge cases less covered.

## UNVERIFIED

- The master plan's figure P(theta_t > theta_i) of about 0.99 for Beta(5,2) against Beta(6,16). Task 2.2 (`tests/test_stats_hand.py`) computed it: the exact closed-form value is 0.9848 (1 - 6 E[Y^5] + 5 E[Y^6] with Y ~ Beta(6,16)), and the Monte Carlo estimate with seed 1 and 200000 samples is 0.98526. The exact value rounds to 0.98 and the Monte Carlo estimate to 0.99, so "about 0.99" is only approximately right (0.985 is the honest figure). The plan's figure stays UNVERIFIED as stated; the computed values are the reference. The tests assert the computed values. Practical effect: with `multiplicity: none` this pair clears a `pi_0` of 0.90 and misses 0.99. Under the shipped `multiplicity: bonferroni` the threshold is higher and depends on m.
- How users read the unlabeled 1 to 5 mood buttons. Task 9.7 found no labels on the ends of the scale; only the API schema defines 5 as very good.
- Whether the safety detector will expose elevated bands. The frame field `band` is always `none` in Phase C.
- Effect of UTC day boundaries on real users.
- Behavior against a live Supabase project (no project exists yet).

## Owner decisions needed later

`pi_0` and the other policy values, `min_non_topic_days`, review of all content files, Roman Urdu validator patterns, timezone handling.

## Changes after first implementation

The first implementation of task 9.1 (commit e2cd791) had three problems. The owner approved these fixes:

1. **The legacy detector no longer runs when evidence history is given.** When a Phase C config file failed to load, `respond` fell back to the Phase B path, and that path called the legacy `detect_patterns` whenever conversation history was also passed. Requirement 12.2 forbids calling it whenever evidence history is provided, and Requirement 3.2 says a missing policy surfaces no Pattern_Insight. The fallback now answers through the Phase B prompt with no pattern insight. The trace still records `pipeline: "phase_b_fallback"` and the failed version as `unavailable`.
2. **`concern_available` now needs a topic from the current message.** With the placeholder policy (7 concerns, `pattern-policy-0.1.0` at the time; `pattern-policy-0.2.0` keeps every value the concern ranking reads), a single concern stays ambiguous until it has 6 concern-days. This was checked by running `rank_concerns` with 1 to 8 days. Before the fix, `concern_available` was true as soon as any concern had one concern-day. Rule `ambiguous_concern_clarifies` then turned every confident message in that period into a `clarify` turn, including a happy message about something else. Now `concern_available` is true only when a topic of the current message belongs to a concern with at least one concern-day (history plus the current message). Ranking, `present_concerns`, `allowed_claims` and alternatives are unchanged.
3. **Acts that forbid a question no longer require a closing question.** The act guidance in `app/chat/persona.py` tells the model not to ask a question for `summarize` and `offer_guidance`, and for `discuss` when the user asked a question (rule `direct_question` in `config/dialogue_acts.yaml`: answer first, no question back). The frame still required a closing question on `clarify` and pattern turns, so a reply that obeyed the act failed `missing_question` and often ended in the template. On those turns the frame now has `must_end_with_question` false and no pattern question, and `respond` returns no insight; the insight can surface on a later turn. The strategy stays as decided, so the clarify guidance (do not guess) still reaches the prompt. The helper `act_forbids_question` in `persona.py` holds this list, and a test checks it against the prompt text.

Requirement wording: only 6.8 changed, and its number is the same. It said that while the Ambiguity_Flag is true the engine must present the top two concerns or select clarify. Fix 2 contradicts that: an unrelated message on an ambiguous history does neither. It now also allows presenting no concern, which matches design Property 11 (zero or at least two concerns, never one). `design.md` was updated to match the code for the concern decision inputs, the `must_end_with_question` rule, the config-failure fallback and the `ChatResult` fields.

## Recurrence counting unit and multiplicity correction (task 5.5)

The owner approved this change after the task 10.4 evaluation. The code is in commit b16b119: `app/reasoning/policy.py`, `app/reasoning/insights.py`, `config/pattern_policy.yaml` and the trace pattern entries in `app/chat/orchestrator.py`.

**Evidence.** The task 10.4 synthetic evaluation (`docs/eval_reports/synthetic_patterns.md`: seed 20260101, `pattern-policy-0.1.0`, 100 injected and 100 control users per language) found recall 100/100 in both languages. It also found false insights for 96/100 control users in `en` and 95/100 in `roman_ur` at `pi_0` 0.90, and still for 36/100 and 31/100 at `pi_0` 0.99.

**Likely causes (not measured).** Two causes are likely. Neither has been measured.

1. Each user is tested on up to 18 (topic, emotion) pairs (6 topics times 3 difficult emotions), and 0.1.0 applies no multiplicity correction.
2. 0.1.0 counts days. A day with more messages is more likely to be both a topic-day and an emotion-day, so a topic and an emotion can look linked through the number of messages per day even when they are unrelated within each message.

**Change.** `PatternPolicy` has two new required settings, `unit` (`day` or `message`) and `multiplicity` (`none` or `bonferroni`). `pattern-policy-0.2.0` ships `unit: message` and `multiplicity: bonferroni`. Every other value is the same as in 0.1.0 (test `test_shipped_policy_is_0_1_0_plus_unit_and_multiplicity`) and stays a placeholder. A policy file without the two settings, such as a 0.1.0 file, fails validation, so the engine then shows no insights instead of counting days without a correction.

- **Message-level comparison.** For topic c and difficult emotion e, n is the number of the user's messages that contain c, and k is the number of those that are Emotion_Messages of e. An Emotion_Message is the Emotion_Day rule applied to one message: its top emotion is e with a confidence at or above `threshold.clarify`. n_i and k_i are the same counts over the user's other messages. The Beta posteriors, both priors and the seeded Monte Carlo Pi are unchanged.
- **Spread gates kept.** They still count days under both units: at least 3 topic-days (`min_topic_days`), at least 14 days from the first to the last topic-day (`min_span_days`), and at least 3 non-topic days (`min_non_topic_days`). Under `unit: message` a non-topic day is any day with a message that does not contain c, so a day with both kinds of message counts.
- **Corrected threshold.** m is the number of the history's (topic, difficult emotion) pairs that pass the non-Pi gates, which are the spread gates: 3 for each topic that passes, at most 18. m is counted before corrections, so a pair the user rejected still counts and rejecting one insight never lowers the bar for another. Under `bonferroni` the threshold is t = 1 - (1 - pi_0) / m, about 0.99444 for pi_0 0.90 and m = 18. Under `none`, t = pi_0. The primary Pi must reach t, and so must the Jeffreys Pi while `require_prior_robust` is true. When m = 0 no pair reaches the Pi gate, so t is never computed.
- **What the correction is.** It is a Bonferroni-style approximation. It treats Pi, a posterior probability of direction, like one minus a one-sided p-value. Pi is not a p-value, so Bonferroni's family-wise error bound does not carry over, and no family-wise error rate is guaranteed. It will be evaluated on synthetic data only, in task 10.5.
- **Trace.** Each trace pattern entry records `unit`, `topic_days`, `m` and `threshold` beside the counts (in the policy's unit) and both Pi values. `PatternInsight` carries the same four fields.

**0.1.0 reproduced.** `unit: day` with `multiplicity: none` is the 0.1.0 detector. The test `test_day_none_reproduces_the_0_1_0_detector` (`tests/test_insights_unit_multiplicity.py`) compares it field by field with `tests/fixtures/insights_day_none_expected.json`. That fixture holds the output of `score_candidates` and `select_insights` captured at commit b8c7794, before task 5.5 changed any code. It covers 17 histories: the 9 hand-made histories of `tests/test_insights.py` and 8 seeded synthetic users (seed 7, 2 injected and 2 control users per language), at pi_0 0.90 and 0.99, with and without a rejected key, using 2000 Monte Carlo samples. All 17 cases pass.

**Limitations.**

- Messages on the same day often share a mood, but the message-level comparison treats them as independent. On real data its posteriors can therefore be overconfident, and one day's mood repeated over several messages can push Pi past the threshold. The spread gates require the topic on several separate days, but they do not limit how much one busy day weighs.
- The synthetic generator (`ml/eval/synthetic_history.py`) draws each message's emotion independently, so the synthetic evaluation cannot show this overconfidence.
- The generator uses the same settings for both languages. The language changes only the random seed and the ids and `language` field it writes, so the `en` and `roman_ur` results are two samples of the same process and do not compare the languages.

**Results (task 10.5, seed 20260101, 50 injected and 50 control users per language, `pattern-policy-0.2.0`, 20000 Monte Carlo samples, synthetic data only).** At pi_0 0.90 recall is 50/50 in both languages for all four combinations. Control false insights, `en` / `roman_ur`: day + none 48/50 and 50/50; day + bonferroni 10/50 and 9/50; message + none 41/50 and 43/50; message + bonferroni (shipped) 4/50 and 4/50. Injected-user false insights for the shipped combination are 5/50 (`en`) and 8/50 (`roman_ur`). Intervals are in `docs/eval_reports/synthetic_patterns.md`; with n = 50 they are wide (for 4/50, 95% Wilson 3.2 to 18.8%). A separate day + none run with 100 + 100 users reproduced the 10.4 numbers (recall 100/100, control false insights 96/100 `en` and 95/100 `roman_ur`). The false-insight rate is lower under the shipped combination but not zero, and these figures say nothing about real users. The policy values stay placeholders.
