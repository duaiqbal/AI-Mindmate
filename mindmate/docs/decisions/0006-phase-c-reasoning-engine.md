# 0006 - Reasoning engine stages S2 to S5 (Phase C)

## Status and date

Accepted for implementation (system clock date to be filled when committed). Spec: `.kiro/specs/phase-c-reasoning-engine/`.

## Context

Phase B gave the backend auth, RLS-enforced Postgres, consent and persistence. Today the pattern detector counts turns in one conversation, the decision table has four rules (`reasoning-rules-0.1.0`), and the mood trend is a per-day average. Phase C adds stored evidence, a Beta-Binomial recurrence test, a Mann-Kendall trend test, a Dirichlet concern ranking, a typed `ReasoningFrame`, validator grounding checks and a stored reasoning trace.

## Decisions

1. **Standard-library statistics only.** `random.Random(seed)`, `math.erf` and `statistics.median` cover Beta sampling, the normal CDF and Sen slope. `numpy` and `scipy` are not core dependencies. Sample sizes are small. No new runtime dependency.
2. **UTC calendar day.** An evidence "day" is the UTC date of the message. Limitation: `profiles` has no timezone column, so a user's evening can fall on the next UTC day and one local day can be split in two. Local-time days would need a timezone field. The effect on pattern results is not measured.
3. **Design assumptions awaiting owner confirmation.**
   - `min_non_topic_days` (default 3): the master plan does not specify it. Without it the comparison rate on non-topic days would rest on almost no data.
   - `require_prior_robust` (default true): a pattern must reach `pi_0` under both the primary prior (a = 1) and the Jeffreys prior (a = 0.5).
4. **Placeholder policy values.** `config/pattern_policy.yaml` ships `pi_0` 0.90, 3 topic-days, 14-day span, Mann-Kendall minimum n 7 and alpha 0.05. These are placeholders awaiting owner and supervisor confirmation and are not tuned on data.
5. **Mood direction assumption.** A higher mood value is assumed to mean a better mood, so a rising Mann-Kendall trend means improving mood. This has not been checked against the frontend mood UI. Task 9.7 checks it and updates this record.
6. **Content files are PENDING HUMAN REVIEW.** Topic cues, the concern ontology and alternatives start with a `PENDING HUMAN REVIEW` header and an empty `reviewed_by`. Drafts are not presented as reviewed. No crisis content, phone numbers, URLs or helpline names are added.
7. **Roman Urdu validator patterns ship empty.** The schema, loader and tests exist, the lists are empty and the file is marked `PENDING HUMAN REVIEW`. The trace records `roman_ur_patterns_loaded: false` while they are empty. Until a human authors patterns, Roman Urdu drafts get only the English hard-rule patterns, the frame grounding and the question check.
8. **Property tests deferred; `hypothesis` not added.** The owner chose to run only the core tasks, so every property-test sub-task (marked `*` in `tasks.md`) is deferred. Adding `hypothesis` now would leave an unused dependency. If those tasks are run later, `hypothesis` will be added to the `dev` extra with an exact pin whose version is confirmed on PyPI at that time, with the one-line reason "property-based tests for the statistics and validator". Until then the unit and example tests inside each implementation task carry the coverage.

## Dependencies

None added by task 1.1.

## Risks

- Placeholder thresholds can surface too many or too few insights. The synthetic evaluation (task 10, first cut-line candidate) measures this only on synthetic data.
- Keyword topic cues have low recall, and emotion labels are noisy, so patterns will miss real recurrences.
- Days are not independent, which the Beta-Binomial model ignores.
- Deferred property tests leave input-space edge cases less covered.

## UNVERIFIED

- The master plan's figure P(theta_t > theta_i) of about 0.99 for Beta(5,2) against Beta(6,16). Task 2.2 (`tests/test_stats_hand.py`) computed it: the exact closed-form value is 0.9848 (1 - 6 E[Y^5] + 5 E[Y^6] with Y ~ Beta(6,16)), and the Monte Carlo estimate with seed 1 and 200000 samples is 0.98526. The exact value rounds to 0.98 and the Monte Carlo estimate to 0.99, so "about 0.99" is only approximately right (0.985 is the honest figure). The plan's figure stays UNVERIFIED as stated; the computed values are the reference. The tests assert the computed values. Practical effect: this pair clears a `pi_0` of 0.90 and misses 0.99.
- Whether a higher mood value means a better mood in the frontend (task 9.7).
- Whether the safety detector will expose elevated bands. The frame field `band` is always `none` in Phase C.
- Effect of UTC day boundaries on real users.
- Behavior against a live Supabase project (no project exists yet).

## Owner decisions needed later

`pi_0` and the other policy values, `min_non_topic_days`, review of all content files, Roman Urdu validator patterns, timezone handling.

## Changes after first implementation

The first implementation of task 9.1 (commit e2cd791) had three problems. The owner approved these fixes:

1. **The legacy detector no longer runs when evidence history is given.** When a Phase C config file failed to load, `respond` fell back to the Phase B path, and that path called the legacy `detect_patterns` whenever conversation history was also passed. Requirement 12.2 forbids calling it whenever evidence history is provided, and Requirement 3.2 says a missing policy surfaces no Pattern_Insight. The fallback now answers through the Phase B prompt with no pattern insight. The trace still records `pipeline: "phase_b_fallback"` and the failed version as `unavailable`.
2. **`concern_available` now needs a topic from the current message.** With the placeholder policy (7 concerns, `pattern-policy-0.1.0`), a single concern stays ambiguous until it has 6 concern-days. This was checked by running `rank_concerns` with 1 to 8 days. Before the fix, `concern_available` was true as soon as any concern had one concern-day. Rule `ambiguous_concern_clarifies` then turned every confident message in that period into a `clarify` turn, including a happy message about something else. Now `concern_available` is true only when a topic of the current message belongs to a concern with at least one concern-day (history plus the current message). Ranking, `present_concerns`, `allowed_claims` and alternatives are unchanged.
3. **Acts that forbid a question no longer require a closing question.** The act guidance in `app/chat/persona.py` tells the model not to ask a question for `summarize` and `offer_guidance`, and for `discuss` when the user asked a question (rule `direct_question` in `config/dialogue_acts.yaml`: answer first, no question back). The frame still required a closing question on `clarify` and pattern turns, so a reply that obeyed the act failed `missing_question` and often ended in the template. On those turns the frame now has `must_end_with_question` false and no pattern question, and `respond` returns no insight; the insight can surface on a later turn. The strategy stays as decided, so the clarify guidance (do not guess) still reaches the prompt. The helper `act_forbids_question` in `persona.py` holds this list, and a test checks it against the prompt text.

Requirement wording: only 6.8 changed, and its number is the same. It said that while the Ambiguity_Flag is true the engine must present the top two concerns or select clarify. Fix 2 contradicts that: an unrelated message on an ambiguous history does neither. It now also allows presenting no concern, which matches design Property 11 (zero or at least two concerns, never one). `design.md` was updated to match the code for the concern decision inputs, the `must_end_with_question` rule, the config-failure fallback and the `ChatResult` fields.
