# Synthetic pattern-detection evaluation

- Pattern policy version: pattern-policy-0.2.0
- Topic cues version: pattern-topics-0.1.0
- Seed: 20260101
- Cohort per language: 50 injected users, 50 control users
- Shipped pi_0: 0.9 (placeholder awaiting owner and supervisor approval)
- pi_0 grid: 0.8, 0.9, 0.95, 0.99
- Monte Carlo samples per Pi: 20000; emotion-day confidence cut: 0.55
- Generator: days per user 60 to 90; messages per day 0 to 3; topic rate per message and topic 0.25; injected pairs per injected user 1; injected-topic messages relabelled to the injected emotion with probability 0.8; labelled confidence 0.8; base emotion mix joy 0.25, sadness 0.1, fear_anxiety 0.1, anger 0.05, neutral 0.5

The data is synthetic: emotion labels are set directly by a seeded generator, with no emotion model, no LLM and no message text. Real-user performance is unmeasured. Languages are reported separately and never pooled.

Definitions: recall counts injected users with an insight for an injected topic and emotion pair. Control false-insight rate counts control users with any insight. Injected-user false-insight rate counts injected users with an insight for a pair that was not injected. Intervals are 95% Wilson intervals.

Counting units: day counts days, message counts messages. Multiplicity: none uses pi_0 as the threshold; bonferroni uses 1 - (1 - pi_0) / m. The shipped combination is message + bonferroni. The generator draws emotions independently per message, so the overconfidence that same-day mood dependence can cause in message-level posteriors cannot show up in this evaluation.

## Language: en, unit day, multiplicity none

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 50/50 = 100.0% [95% CI 92.9, 100.0] | 50/50 = 100.0% [95% CI 92.9, 100.0] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 48/50 = 96.0% [95% CI 86.5, 98.9] | 50/50 = 100.0% [95% CI 92.9, 100.0] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 44/50 = 88.0% [95% CI 76.2, 94.4] | 41/50 = 82.0% [95% CI 69.2, 90.2] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 18/50 = 36.0% [95% CI 24.1, 49.9] | 21/50 = 42.0% [95% CI 29.4, 55.8] |

## Language: en, unit day, multiplicity bonferroni

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 20/50 = 40.0% [95% CI 27.6, 53.8] | 23/50 = 46.0% [95% CI 33.0, 59.6] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 10/50 = 20.0% [95% CI 11.2, 33.0] | 10/50 = 20.0% [95% CI 11.2, 33.0] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 2/50 = 4.0% [95% CI 1.1, 13.5] | 4/50 = 8.0% [95% CI 3.2, 18.8] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 1/50 = 2.0% [95% CI 0.4, 10.5] | 2/50 = 4.0% [95% CI 1.1, 13.5] |

## Language: en, unit message, multiplicity none

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 49/50 = 98.0% [95% CI 89.5, 99.6] | 49/50 = 98.0% [95% CI 89.5, 99.6] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 41/50 = 82.0% [95% CI 69.2, 90.2] | 40/50 = 80.0% [95% CI 67.0, 88.8] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 36/50 = 72.0% [95% CI 58.3, 82.5] | 31/50 = 62.0% [95% CI 48.2, 74.1] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 6/50 = 12.0% [95% CI 5.6, 23.8] | 7/50 = 14.0% [95% CI 7.0, 26.2] |

## Language: en, unit message, multiplicity bonferroni (shipped combination)

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 6/50 = 12.0% [95% CI 5.6, 23.8] | 7/50 = 14.0% [95% CI 7.0, 26.2] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 4/50 = 8.0% [95% CI 3.2, 18.8] | 5/50 = 10.0% [95% CI 4.3, 21.4] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 3/50 = 6.0% [95% CI 2.1, 16.2] | 4/50 = 8.0% [95% CI 3.2, 18.8] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 0/50 = 0.0% [95% CI 0.0, 7.1] | 1/50 = 2.0% [95% CI 0.4, 10.5] |

## Language: roman_ur, unit day, multiplicity none

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 50/50 = 100.0% [95% CI 92.9, 100.0] | 50/50 = 100.0% [95% CI 92.9, 100.0] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 50/50 = 100.0% [95% CI 92.9, 100.0] | 48/50 = 96.0% [95% CI 86.5, 98.9] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 45/50 = 90.0% [95% CI 78.6, 95.7] | 39/50 = 78.0% [95% CI 64.8, 87.2] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 14/50 = 28.0% [95% CI 17.5, 41.7] | 20/50 = 40.0% [95% CI 27.6, 53.8] |

## Language: roman_ur, unit day, multiplicity bonferroni

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 15/50 = 30.0% [95% CI 19.1, 43.8] | 22/50 = 44.0% [95% CI 31.2, 57.7] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 9/50 = 18.0% [95% CI 9.8, 30.8] | 13/50 = 26.0% [95% CI 15.9, 39.6] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 5/50 = 10.0% [95% CI 4.3, 21.4] | 9/50 = 18.0% [95% CI 9.8, 30.8] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 0/50 = 0.0% [95% CI 0.0, 7.1] | 2/50 = 4.0% [95% CI 1.1, 13.5] |

## Language: roman_ur, unit message, multiplicity none

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 49/50 = 98.0% [95% CI 89.5, 99.6] | 49/50 = 98.0% [95% CI 89.5, 99.6] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 43/50 = 86.0% [95% CI 73.8, 93.0] | 44/50 = 88.0% [95% CI 76.2, 94.4] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 34/50 = 68.0% [95% CI 54.2, 79.2] | 27/50 = 54.0% [95% CI 40.4, 67.0] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 8/50 = 16.0% [95% CI 8.3, 28.5] | 11/50 = 22.0% [95% CI 12.8, 35.2] |

## Language: roman_ur, unit message, multiplicity bonferroni (shipped combination)

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 8/50 = 16.0% [95% CI 8.3, 28.5] | 12/50 = 24.0% [95% CI 14.3, 37.4] |
| 0.9 (shipped) | 50/50 = 100.0% [95% CI 92.9, 100.0] | 4/50 = 8.0% [95% CI 3.2, 18.8] | 8/50 = 16.0% [95% CI 8.3, 28.5] |
| 0.95 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 4/50 = 8.0% [95% CI 3.2, 18.8] | 4/50 = 8.0% [95% CI 3.2, 18.8] |
| 0.99 | 50/50 = 100.0% [95% CI 92.9, 100.0] | 0/50 = 0.0% [95% CI 0.0, 7.1] | 0/50 = 0.0% [95% CI 0.0, 7.1] |
