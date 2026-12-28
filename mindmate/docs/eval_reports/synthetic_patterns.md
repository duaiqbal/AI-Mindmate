# Synthetic pattern-detection evaluation

- Pattern policy version: pattern-policy-0.1.0
- Topic cues version: pattern-topics-0.1.0
- Seed: 20260101
- Cohort per language: 100 injected users, 100 control users
- Shipped pi_0: 0.9 (placeholder awaiting owner and supervisor approval)
- pi_0 grid: 0.8, 0.9, 0.95, 0.99
- Monte Carlo samples per Pi: 20000; emotion-day confidence cut: 0.55
- Generator: days per user 60 to 90; messages per day 0 to 3; topic rate per message and topic 0.25; injected pairs per injected user 1; injected-topic messages relabelled to the injected emotion with probability 0.8; labelled confidence 0.8; base emotion mix joy 0.25, sadness 0.1, fear_anxiety 0.1, anger 0.05, neutral 0.5

The data is synthetic: emotion labels are set directly by a seeded generator, with no emotion model, no LLM and no message text. Real-user performance is unmeasured. Languages are reported separately and never pooled.

Definitions: recall counts injected users with an insight for an injected topic and emotion pair. Control false-insight rate counts control users with any insight. Injected-user false-insight rate counts injected users with an insight for a pair that was not injected. Intervals are 95% Wilson intervals.

## Language: en

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 100/100 = 100.0% [95% CI 96.3, 100.0] | 100/100 = 100.0% [95% CI 96.3, 100.0] | 99/100 = 99.0% [95% CI 94.6, 99.8] |
| 0.9 (shipped) | 100/100 = 100.0% [95% CI 96.3, 100.0] | 96/100 = 96.0% [95% CI 90.2, 98.4] | 97/100 = 97.0% [95% CI 91.5, 99.0] |
| 0.95 | 100/100 = 100.0% [95% CI 96.3, 100.0] | 87/100 = 87.0% [95% CI 79.0, 92.2] | 82/100 = 82.0% [95% CI 73.3, 88.3] |
| 0.99 | 100/100 = 100.0% [95% CI 96.3, 100.0] | 36/100 = 36.0% [95% CI 27.3, 45.8] | 34/100 = 34.0% [95% CI 25.5, 43.7] |

## Language: roman_ur

| pi_0 | Recall | False insight (controls) | False insight (injected users) |
|---|---|---|---|
| 0.8 | 100/100 = 100.0% [95% CI 96.3, 100.0] | 98/100 = 98.0% [95% CI 93.0, 99.4] | 100/100 = 100.0% [95% CI 96.3, 100.0] |
| 0.9 (shipped) | 100/100 = 100.0% [95% CI 96.3, 100.0] | 95/100 = 95.0% [95% CI 88.8, 97.8] | 97/100 = 97.0% [95% CI 91.5, 99.0] |
| 0.95 | 100/100 = 100.0% [95% CI 96.3, 100.0] | 87/100 = 87.0% [95% CI 79.0, 92.2] | 77/100 = 77.0% [95% CI 67.8, 84.2] |
| 0.99 | 100/100 = 100.0% [95% CI 96.3, 100.0] | 31/100 = 31.0% [95% CI 22.8, 40.6] | 36/100 = 36.0% [95% CI 27.3, 45.8] |
