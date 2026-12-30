# MindMate AI: Viva Question Bank

Companion to `MindMate_AI_Master_Technical_Documentation.md`. Questions are grouped by topic and graded **[B] basic, [I] intermediate, [A] advanced, [E] expert, [C] challenging follow-up**. Every answer uses only facts that are verified in the master document; where something is not done, the answer says so. Section references (for example "master 3.6") point to the master document.

Tip for the viva: answer with the reason first, then the evidence (file, number or test), then the limitation. Never claim a result that is not in `docs/eval_reports/`.

---

## 1. Project introduction and problem justification

**[B] Q1. What is MindMate AI in one sentence?**
A non-diagnostic wellbeing companion for English and Roman Urdu users that detects emotion with calibrated confidence, chooses how to respond from auditable rules, keeps safety independent of the language model, and only uses the LLM to write the wording.

**[B] Q2. What problem does it solve?**
People who need to talk often do not seek help (stigma, cost, access). General chatbots react to each message in isolation, treat emotion guesses as facts, handle Roman Urdu poorly, and rely on the same model for safety. MindMate targets a reflective companion where interpretations are uncertain, explainable, correctable, and separate from safety. (master 1.1)

**[I] Q3. Why is it not a diagnostic or therapy tool?**
Diagnosis requires trained clinicians, clinical data and regulatory responsibility we do not have. A wrong label can harm a user. So the product rules forbid naming conditions, giving medication or treatment advice, or stating a cause the user did not state, and the output validator enforces part of this. (master 5.9)

**[A] Q4. Who are your users and why Roman Urdu?**
University students and young professionals in Pakistan. Informal Pakistani writing online is very often Roman Urdu, which has no standard spelling and little labelled data, so it is both important and under-served. Urdu script is out of scope for this FYP because we had no verified emotion model or time to evaluate it. (master 1.4, 3.2)

**[C] Q5. Isn't a chatbot for mental wellness inherently risky? Why build it at all?**
Yes, which is why the design puts safety first and keeps it out of the LLM's control, asks rather than guesses when unsure, and never diagnoses. The honest limitation today is that the crisis content (phrases and helplines) is not yet written, so the safety layer cannot trigger. We would not deploy publicly before that exists. Login is already implemented; a live Supabase test is not yet done (UNVERIFIED). (master 2.4, 4.7, 5.6)

---

## 2. AI, ML, NLP and deep learning fundamentals

**[B] Q6. What is the difference between AI, ML and deep learning?**
AI is the goal of systems behaving intelligently. ML is the approach of learning patterns from data instead of hand-writing every rule. Deep learning is ML with multi-layer neural networks. MindMate uses all three: rule-based AI (decision tables), an ML classifier (emotion), and deep learning inside that classifier (a transformer).

**[B] Q7. What is supervised classification?**
Learning a mapping from inputs to labels from labelled examples. Our English model was trained by its author on GoEmotions comments labelled with emotions; we use it to predict labels for new messages. We did not train it ourselves.

**[I] Q8. What is tokenisation and why does it matter here?**
It splits text into units the model knows. Our model uses byte-level BPE, so an unfamiliar word is broken into known sub-word pieces, and nothing is ever "out of vocabulary". It matters because we must tokenise exactly as the model was trained, which is why we load the model's own `tokenizer.json` with the `tokenizers` library and truncate at 128 tokens as in the evaluation. (master 3.1.2)

**[I] Q9. What are precision, recall and F1?**
Precision: of the messages we labelled anger, how many were anger. Recall: of the real anger messages, how many we caught. F1 is their harmonic mean, `2PR / (P + R)`, which is low if either is low. For anger we measured precision 0.615, recall 0.519, F1 0.563. (master 8.2)

**[I] Q10. Why use macro-F1 instead of accuracy?**
Accuracy is dominated by large classes: joy has 1,863 test rows and fear_anxiety only 80. Macro-F1 averages per-class F1 equally, so weak minority classes stay visible. Our accuracy is 0.7575 but macro-F1 is 0.7104, and the gap comes mainly from anger. (master 8.2)

**[A] Q11. What is a confusion matrix telling you about your model?**
Rows are true labels and columns predicted labels. Ours shows the main error is anger predicted as neutral (213 of 572 anger rows) and joy and neutral confused with each other (238 and 208). So anger is often under-detected, and neutral is a common fallback for weak signals. (master 8.2)

**[A] Q12. What is overfitting and how did you avoid misleading results?**
Overfitting is when a model fits its training data but generalises poorly. Since we did not train, the main risk is evaluating on data the model has seen. We used a frozen test set with a checked SHA-256 hash, fitted the only parameter we learned (temperature) on the validation split, and reported intervals. We also state that leakage from the model author's training is UNVERIFIED. (master 8.2)

**[E] Q13. Why report a 95% confidence interval and how was it computed?**
A single number hides sampling uncertainty. For accuracy we used the Wilson score interval (0.7446-0.7699), which stays reliable near 0 and 1. For macro-F1 there is no closed-form variance, so we bootstrapped: 1,000 resamples of the test set with replacement (seed 42), macro-F1 on each, and the 2.5th and 97.5th percentiles (0.6889-0.7308). (master 8.2)

---

## 3. Transformers, embeddings, LLMs and RAG

**[B] Q14. What is a transformer?**
A neural network built from self-attention layers, where every token weighs every other token to build a context-aware representation. RoBERTa-base, which our English model uses, has 12 layers with 12 attention heads and 768-dimensional vectors. (master 3.1.2)

**[I] Q15. Explain self-attention mathematically.**
Each token vector is projected to a query Q, key K and value V. Attention is `softmax(Q K^T / sqrt(d_k)) V`: queries are compared with keys to get weights, the weights are normalised by softmax, and values are mixed by those weights. Dividing by `sqrt(d_k)` keeps the scores from growing too large as dimensions increase, which would make the softmax too peaked.

**[I] Q16. What is the difference between BERT-style models and GPT-style LLMs?**
BERT and RoBERTa are encoders that read the whole sentence in both directions and are good at classification; we use one to detect emotion. GPT-style models are decoders that generate text one token at a time; we use one (Cloudflare Workers AI first, OpenRouter as fallback) only to write replies.

**[A] Q17. What is quantisation and what did it cost you?**
Storing weights as 8-bit integers instead of 32-bit floats, about four times smaller and faster on a CPU. The model's author reports almost no loss on their split; we measured our own results on the int8 model directly, so our 0.7575 accuracy already includes any quantisation cost. (master 3.1.2)

**[A] Q18. What is an embedding and where would you use one?**
A vector that represents meaning so that similar texts are close together, measured by cosine similarity `a.b / (|a||b|)`. MindMate does not use embeddings today. They would be used for optional RAG: embed reviewed content and the user's message, then retrieve the nearest passages. (master 3.9)

**[A] Q19. What is RAG and is it implemented?**
Retrieval-augmented generation: fetch relevant trusted passages and give them to the LLM as context, so answers rest on reviewed content. It is **not implemented**; it is optional and planned after evaluation, with pgvector in Supabase, language filtering and Precision@k per language. (master 3.9)

**[C] Q20. Why not use DSM-5 for RAG, since it is in your folder?**
DSM-5 is a diagnostic manual; retrieving its criteria into replies would push the system towards diagnosis, which the product forbids, and it is copyrighted. It is a reference source only, used for background and, in future, as a block-list of condition names for the validator. (master 3.3)

**[E] Q21. Why pgvector instead of FAISS or Chroma?**
We already use Supabase Postgres. pgvector keeps vectors in the same database, the same backups and the same row-level security. FAISS is an in-process library with no persistence or access control, and Chroma would be an extra service. Our scale is small, so pgvector's search speed is sufficient. (master 3.9, 6)

---

## 4. Emotion recognition and psychological reasoning

**[B] Q22. Which emotions do you detect?**
Five core labels: joy, sadness, fear_anxiety, anger, neutral. They drive decisions. The English model also gives 28 fine labels (such as nervousness or gratitude), which are stored for display only. (master 3.1)

**[I] Q23. How do 28 fine labels become 5 core labels?**
Each fine label gets a sigmoid probability, because GoEmotions is multi-label. Each core label's score is the **maximum** sigmoid within its Ekman group (from `ekman_mapping.json` and `label_maps.yaml`). Those scores are clipped, turned into log-odds and passed through a softmax with a temperature, giving a calibrated distribution. Disgust and surprise map to no core label. (master 3.1.3)

**[A] Q24. Why the maximum and not the sum or mean?**
A core emotion should count as present if any one of its fine emotions is strong. The sum would favour groups with more fine labels (joy's group is larger than fear's), and the mean would dilute one strong signal with many weak ones.

**[C] Q25. Why drop disgust and surprise instead of forcing them into a core label?**
Neither fits a core label cleanly; forcing them would add label noise. The dataset preparation dropped them too, so the model's evaluation and the core label set stay consistent. A user feeling disgust will usually still score on anger or neutral.

**[I] Q26. What psychological reasoning does MindMate actually perform today?**
Within one conversation: nuances from a feeling taxonomy, a strategy from the emotion and its confidence, a dialogue act from the conversation state, and a gentle challenge to all-or-nothing statements. Across sessions (Phase C, built on the stored data from Phase B): for each message we store derived evidence (topics, the calibrated emotion distribution and the day, never the text) and from it compute a recurring topic-and-feeling pattern (Beta-Binomial), a mood trend (Mann-Kendall) and a ranking of a closed, non-clinical list of concerns (Dirichlet). A decision table picks the strategy, and the LLM only receives a typed ReasoningFrame. A pattern is offered as a hedged question with the user's own words as evidence and alternatives, and the user can reject it. Limits: the topic cues, concerns and alternatives are drafts that no human has reviewed, the thresholds are placeholders, it was tested on synthetic users only, and no screen shows insights yet. (master 3.4, 8.10)

**[A] Q27. How do you detect a pattern without inventing one?**
By requiring evidence, not a count of two. For a topic and a difficult emotion we compare the share of the user's messages about that topic that carry the emotion with the share among their other messages, each with a Beta posterior. An insight needs all of these: at least 3 topic-days, a span of at least 14 days, at least 3 non-topic days, and `P(rate with the topic > rate otherwise)` at or above a corrected threshold under two different priors. At most 2 insights are returned, only for the strategies reflect and support. The result is explained as "based on these entries" with the user's own words, and the user can reject it (implemented, Phase C). Limits: the numbers are placeholders, and keyword topic cues and noisy emotion labels can still produce a wrong insight, so it is always a question. (master 3.4)

**[E] Q28. Why Mann-Kendall for mood trends instead of linear regression?**
Mood ratings are ordinal (1-5), few, and not normally distributed. Mann-Kendall is non-parametric: it counts how often later values are higher or lower than earlier ones, with a correction for ties. For example 4,3,3,2,2,3,2 gives S = -11, Var = 37, Z = -1.64, p about 0.10, so we say "not enough evidence yet" rather than "your mood is falling". It is implemented: `classify_trend` returns the label in the optional `trend` object of `GET /v1/mood/trends`, only with at least 7 daily values in the last 30 days and `p < 0.05` (placeholders), and a test reproduces this worked example. Limits: no screen shows the label yet, and the "higher mood is better" assumption was confirmed against the API schema only (Q74). (master 3.4)

**[C] Q29. Isn't "cognitive distortion detection" just keyword matching?**
Today, yes, and we say so: only overgeneralisation cues ("always", "never", "everyone", "hamesha") trigger a gentle challenge, at most once in four turns. A distortion tagger is optional future work. We chose cues over an ML model because no labelled distortion data is available to us, and a false accusation of distorted thinking would be harmful.

---

## 5. Uncertainty, calibration and thresholds

**[B] Q30. What does "calibrated confidence" mean?**
When the model says 80% confidence, it is right about 80% of the time. After calibration, our predictions with confidence of at least 0.85 were correct 90.7% of the time on the English test set. (master 8.2)

**[I] Q31. What is temperature scaling?**
Dividing the log-odds by one number T before the softmax. T greater than 1 makes over-confident outputs softer. We fitted T = 1.706 on the validation split by minimising negative log-likelihood; it reduced ECE from 0.1297 to 0.0234 on the test set. (master 3.6)

**[A] Q32. Why fit T on validation and not on test?**
Anything tuned on the test set makes the test result optimistic, because the test is no longer unseen. Validation is for choosing settings; the frozen test is used once, for reporting.

**[A] Q33. What is ECE and what are its weaknesses?**
Expected Calibration Error: bin predictions by confidence (we used 15 equal-width bins), and average the gap between accuracy and confidence in each bin, weighted by bin size. It depends on the number of bins and is noisy for small samples, so we also report NLL and Brier score.

**[E] Q34. How will you choose the clarify threshold properly?**
With selective prediction on the validation split: for each threshold t, coverage is the share of messages with confidence at least t, and selective accuracy is the accuracy on those. Choose the smallest t whose lower 95% Wilson bound on selective accuracy reaches a target agreed with the supervisor, separately for each language. The current 0.55 is a placeholder. (master 3.6)

**[C] Q35. Your worried example only got 0.59 confidence. Isn't the model weak on anxiety?**
It is one example, so it proves nothing on its own. On the test set fear_anxiety has F1 0.722, but with only 80 rows its uncertainty is large. Low confidence is exactly the case the gate is designed for: below the threshold MindMate asks rather than assumes.
---

## 6. Model selection and training

**[B] Q36. Did you train your own model?**
No. The owner ruled out training (CPU-only laptop, limited storage and time). We selected, verified, calibrated and evaluated a published model: `SamLowe/roberta-base-go_emotions-onnx`, pinned to revision `90ee0c1c...` with SHA-256 checksums in `ml/models/en_manifest.json`. (master 3.1.1)

**[I] Q37. Why this English model?**
It is fine-tuned on GoEmotions, whose labels map to our five core labels through the official Ekman grouping; it ships an int8 ONNX file, so it runs on a CPU without PyTorch; and it has an MIT licence. A 7-label alternative would have needed a separate export. (master 6)

**[A] Q38. Why is your Roman Urdu result missing?**
The Roman Urdu model (`Inferencelab/roman-urdu-emotion-xlmr-v2`) ships only PyTorch weights and a custom head, so it must be converted to ONNX in Colab first; that step is planned. Also, its card says it was trained on RUEmoCorp, the corpus our Roman Urdu test set comes from, so a score there would only be in-distribution. A fair estimate needs a new hand-written test set. (master 3.2)

**[E] Q39. What would you do if the Roman Urdu model performs poorly on the independent set?**
First, compare it against a simple baseline (character n-gram TF-IDF with logistic regression) on the same set. If it is still weak, fine-tune XLM-R base on our RUEmoCorp training split in Colab, keeping the frozen test untouched. Either way, low confidence routes to clarify, so a weak model degrades into more questions rather than wrong claims.

**[C] Q40. Your English test set excluded ambiguous comments. Isn't 75.8% inflated?**
Probably, relative to real chat, and we state it as a limitation: comments were kept only if all their labels agreed on one core label. It is still a fair comparison set because it is frozen and identical for every method we compare. Real-chat performance needs a separate labelled sample.

---

## 7. Backend, APIs, database and architecture

**[B] Q41. What does the backend do?**
A FastAPI service that runs the chat pipeline (`backend/app/chat/orchestrator.py:respond`), the opener, and APIs for mood, memory, consent, export and delete. (master 4.2)

**[I] Q42. Walk through what happens when a user sends a message.**
The frontend sends the message and the last 10 turns. The API verifies the token and consent, validates the request, and loads the user's stored evidence and corrections. The pipeline then:
1. normalises the text and identifies the language;
2. checks for crisis (on a match it returns a fixed reply, with no LLM call and no evidence stored);
3. predicts emotion on the raw text with a calibrated confidence;
4. tags nuances;
5. builds this message's evidence item and, with the stored evidence, computes the recurrence insights, the mood trend and the concern ranking;
6. chooses a strategy from the YAML table;
7. keeps a pattern insight only for the strategies reflect and support;
8. chooses a dialogue act;
9. builds the ReasoningFrame and a prompt with the user text in untrusted blocks;
10. calls the LLM;
11. validates the reply (hard rules and grounding against the frame) and regenerates once if it fails grounding, is repetitive or asks an uninvited mood question, otherwise uses a template;
12. returns the reply with its strategy, emotion, confidence and dialogue act, and the route stores the analysis with its reasoning trace and the evidence item. (master 2.3, diagrams D2 and D8)

**[A] Q43. Why does the emotion model get raw text while safety gets normalised text?**
The model was evaluated on raw text, so feeding normalised text (lowercased, punctuation stripped) would be train/serve skew. Safety and nuance matching use keyword lists, which work better on normalised text because spelling variants are unified.

**[A] Q44. Describe your database design.**
Supabase Postgres with 11 tables (9 in the first migration, plus `evidence_items` and `insight_corrections` from Phase C), row-level security on all of them (`auth.uid() = user_id`), and cascade delete from the auth user. `evidence_items` holds derived data only, never message text, and `analyses.reasoning_trace` stores the audit record of each decision. It is tested on an ephemeral Postgres. The app connects to it through `PostgresRepository`, which drops to the `authenticated` role and sets the verified user id for each operation so RLS applies. The in-memory store is only a development fallback. No live Supabase run is recorded (UNVERIFIED). (master 4.5)

**[E] Q45. Why row-level security instead of checks in application code?**
With RLS the database itself refuses another user's rows, even if application code has a bug. Combined with querying using the user's own token, a missing check in the API cannot leak data. Application checks alone fail silently when someone forgets one.

**[C] Q46. Is your backend finished?**
Partly. Phase B is done: the API verifies Supabase JWTs (ES256 and RS256 only), stores data per user with RLS, enforces consent and rate limits chat. Phase C is done for the core path: the API stores per-message evidence and a reasoning trace under RLS, lists insights with the user's own words, accepts corrections, and returns a Mann-Kendall trend label. Not done: memory tiers, the crisis content, human review of the reasoning content, and a live Supabase test (UNVERIFIED). (master 4.5, 4.7)

---

## 8. LLM integration

**[B] Q47. Which LLM do you use?**
Free open-weight Gemma models behind one gateway. Order: Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it` first, then the OpenRouter free chain (`google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `z-ai/glm-5.3:free`), then safe templates. The live Cloudflare call has not been run yet (UNVERIFIED). Recorded in `docs/decisions/0001-llm-provider.md` and `docs/decisions/0003-free-llm-providers.md`. (master 3.10)

**[I] Q48. Why not just let the LLM do everything?**
Because the LLM could diagnose, invent causes, ignore uncertainty, or fail at safety. In MindMate it is step 10 of 12 and only writes the wording; safety, emotion, strategy and the dialogue act are decided by our own modules, and its output is validated afterwards. With no LLM at all, the pipeline still returns safe replies.

**[A] Q49. What happens when the LLM fails?**
The provider tries each fallback model on HTTP 404, 429, 502 or 503; the gateway retries with exponential backoff; if everything fails, the pipeline returns a safe template. This is happening today: on 2026-12-15 all three free models were unavailable, so every reply was a template.

**[C] Q50. Your scenario test passed 14 of 16 with the real LLM. Doesn't that prove quality?**
No, and it would be wrong to claim it. In that run every reply was a fallback template, because the provider rejected all calls. The stub run (16/16) shows the rules work; real conversation quality is UNVERIFIED until the provider works and a human rubric is applied. (master 8.7)

---

## 9. Security, privacy and responsible AI

**[B] Q51. How do you protect secrets?**
Only in environment variables; `.env` files are gitignored, only `.env.example` with names is tracked, the API key is a `SecretStr` that is never logged, and CI runs gitleaks. (master 5.2)

**[I] Q52. How do you protect against prompt injection?**
History and the current message are placed in delimited blocks labelled as untrusted text, and runs of `<<<` or `>>>` are removed so users cannot fake a delimiter. The LLM has no tools, so injected instructions cannot trigger actions, and the validator checks the output. A remaining weakness is that instructions and data share one user-role message; a system-role message is planned. (master 5.4)

**[I] Q53. What personal data reaches the LLM provider?**
The prompt after PII masking: emails, `http(s)` links and phone-like numbers are masked; names, addresses and handles are not. Requests set `data_collection: deny`. We will add a template-only mode for users who do not want any text sent. (master 5.5)

**[A] Q54. How is the safety layer independent of the LLM?**
Three ways: it runs first and returns a fixed response on a match without calling the LLM; its package cannot import the LLM module, enforced by `test_safety_no_llm_import.py`, which parses the code (and, since task 12, by `test_no_llm_import_scan.py`, an AST scan of the safety, validator and reasoning packages that also resolves relative imports; dynamic imports are outside both scans); and its content (phrases, helplines) is human-written data, not model output. (master 5.6)

**[E] Q55. How will you set the crisis threshold?**
With decision theory: predict crisis when `P(crisis | x) > C_fp / (C_fp + C_fn)`. If missing a crisis is judged 20 times worse than a false alarm, the threshold is 1/21, about 0.048. The cost ratio is a policy decision for the supervisor and a psychology reviewer; then we report recall with a Wilson interval and the resulting false-positive rate. (master 5.6)

**[C] Q56. Your crisis detector never fires. Isn't that the most dangerous gap?**
It is the most important gap, and we say so openly. The mechanism and its tests exist; the phrases and helplines must be written and verified by people, because generating crisis content or inventing phone numbers with a machine would be irresponsible. Until it exists, the system must not be deployed to real users.

**[C] Q57. Is `/v1/chat` secure?**
It requires a verified Bearer token, stored consent (403 `consent_required` otherwise) and is rate limited per user (default 20 per minute, `CHAT_RATE_LIMIT_PER_MINUTE`). The limiter is in process memory, so several workers multiply the limit. It has not been tested on a live Supabase project (UNVERIFIED). (master 4.7, 5.3)

---

## 10. Technology choices and alternatives

**[I] Q58. Why FastAPI over Flask or Django?**
FastAPI gives typed validation with Pydantic, automatic OpenAPI docs and dependency injection (used for the classifier and auth). Flask lacks built-in validation, and Django brings an ORM and admin we do not need because Supabase provides the database and auth. (master 6)

**[I] Q59. Why ONNX Runtime instead of PyTorch for inference?**
The project rule is CPU-only, quantised ONNX inference locally. ONNX Runtime is small and fast on a CPU, and the int8 model runs in about 19 ms per message; PyTorch is a much larger install and slower on CPU. (master 6)

**[A] Q60. Why not LangChain?**
We have one provider and one call per turn, plus deterministic modules around it. A framework would add dependencies and hide control flow that we need to audit. Our gateway already covers retry, fallback and masking in a few dozen lines.

**[A] Q61. Why decision tables in YAML instead of a learned policy?**
A learned policy needs labelled outcome data we do not have and cannot explain its choices. YAML rules are readable by a supervisor, versioned, validated when loaded, and recorded with each decision, which is what a safety-relevant system needs.

---

## 11. Research gap, novelty and limitations

**[I] Q62. What is your research contribution?**
The combination of calibrated, uncertainty-gated emotion estimation, decision tables for strategy and dialogue acts, a safety layer that is architecturally independent of generation, and separate evaluation for English and Roman Urdu. The evidence is the measured English results and the tested safety architecture. (master 1.3, 10.4)

**[A] Q63. Is it novel?**
We claim only that this combination was not found in the sources we reviewed. Each technique is established; the contribution is their integration for this setting and its evaluation. A systematic literature review in Chapter 2 is still needed to support even that statement.

**[C] Q64. List your biggest limitations honestly.**
1. Roman Urdu has no emotion results yet.
2. The safety content does not exist, so the crisis detector never fires.
3. There are no memory tiers, and login and persistence have not been tested on a live Supabase project (UNVERIFIED).
4. Live LLM replies are currently failing.
5. The English test set is easier than real chat, and leakage from the model author's training is unverified.
6. Language ID is a heuristic with unmeasured accuracy.
7. There is no user study.
8. The pattern and trend logic was tested on synthetic users only, its thresholds are placeholders, and its topic cues, concerns, alternatives and Roman Urdu validator patterns are drafts that no human has reviewed (and Roman Urdu users cannot get a pattern insight until a Roman Urdu emotion model exists).

(master 2.4, 8.10, 10.5)

---

## 12. Testing, evaluation and results

**[B] Q65. How do you test the system?**
749 backend tests (unit, API, database with an ephemeral Postgres for row-level security, AST scans that keep the LLM out of the safety, validator and reasoning packages) and 435 frontend tests (the counts recorded at the frontend checkpoint `ec26418` in `docs/eval_reports/frontend_traceability.md`; ESLint, `tsc -b` and ruff on `app` and `tests` clean; `npm audit` 0), plus an offline harness of 16 scripted conversations. The 27 property-based test entries of Phase C were deferred, so criteria worded "for all inputs" rest on example tests. (master 8.1)

**[I] Q66. What exactly can you claim from your results?**
English accuracy 0.7575 (0.7446-0.7699), macro-F1 0.7104 (0.6889-0.7308) on 4,404 frozen test messages; calibration error reduced from 0.130 to 0.023; about 19 ms median latency on one laptop; that the specified rules hold in tests; and, on seeded synthetic users only (50 injected and 50 control users per language), that the pattern gate found every injected pattern (50/50 per language) while 4/50 control users per language got a false insight at the shipped settings. Nothing about Roman Urdu, safety recall, real conversation quality, user benefit, or pattern and trend detection on real users. (master 8.9, 8.10)

**[A] Q67. What is your planned ablation study?**
Four configurations on a fixed prompt set: A0 plain LLM; A1 adding safety; A2 adding emotion and the uncertainty gate; A3 the full pipeline. Compare forbidden-reply rate, unsupported-claim rate, clarify rate, human ratings and latency. It shows what each layer contributes. It is not done yet. A smaller ablation is done: the pattern gate's counting unit and correction, four combinations, on synthetic users (Q76). (master 8.8, 8.10)

**[E] Q68. How would you evaluate safety fairly?**
On a human-written, frozen crisis test set that the system never trained or tuned on, report recall with a Wilson interval (missed crises matter most), the false-positive rate on ordinary messages, and a list of misses by category, per language. (master 8.5)

**[C] Q69. Is a stub-LLM test meaningful at all?**
Yes, for the rules: it proves that, for example, a draft containing a mood question is regenerated and never reaches the user (our stub drafted 4 such questions and none reached the user). It says nothing about how good a real LLM's replies are, and we never present it that way.

---

## 13. Deployment, scalability and future work

**[I] Q70. How would you deploy MindMate?**
A CPU-only Docker image for the API (models fetched at build time, not stored in git), a static frontend host, Supabase as a managed database and auth, and secrets in environment variables. The hosting provider and free limits are not chosen yet. (master 4.8)

**[A] Q71. How does it scale?**
Inference is about 19 ms per message on one CPU core group, and the model is loaded once per process, so horizontal scaling means more API containers. The LLM provider's rate limits are the real bottleneck, not our code. The database scales with Supabase's plan.

**[A] Q72. What would you build next with more time?**
In order: the LLM provider fix and Roman Urdu emotion; the human-written safety content; memory tiers and a live Supabase test (login, persistence and the reasoning engine over stored evidence are already built); human review of the reasoning content and owner approval of its policy values; human review of the Roman Urdu interface text and a run of the whole app by a person against a live backend (the frontend itself is built); then the full evaluation (safety recall, validator red-team, the A0 to A3 ablation). RAG, a distortion tagger and voice are optional extras only after that. (roadmap)

---

## 14. Reasoning on stored history (Phase C)

**[I] Q73. Why a Beta-Binomial model for recurring patterns, and not "it came up twice"?**
A count of two says nothing about how much data stands behind it or how often the feeling appears when the topic is absent. A Beta-Binomial model gives each rate a distribution that narrows as data arrives, so a thin history cannot look certain, and the result reads as "k of n messages", which a user can check. For a topic and a difficult emotion we take k of the n messages that mention the topic (top emotion with calibrated confidence at or above the clarify threshold) and k_i of the n_i other messages. Each rate gets a `Beta(a + k, a + n - k)` posterior with a = 1, and a second prior (Jeffreys, a = 0.5) must agree. `Pi = P(rate with the topic > rate without)` is a seeded Monte Carlo estimate (20,000 samples), so identical inputs give identical `Pi`. Tests reproduce the hand-computed means (k = 4 of n = 5 gives Beta(5,2) with mean 0.714; k = 5 of n = 20 gives Beta(6,16) with mean 0.273), and `P(Beta(5,2) > Beta(6,16))` computes to about 0.985, so the master plan's "about 0.99" is only approximately right (UNVERIFIED as stated). Limits: the model treats messages as independent, but messages on one day often share a mood, so it can be overconfident on real data; keyword topic cues have low recall; emotion labels are noisy; every threshold is a placeholder. (master 3.4, 8.10)

**[A] Q74. What does the mood trend do in the product, and what stops it from over-reading ordinary ups and downs?**
Mood moves a little every day, so three low days are not a trend, and the app labels a trend only when a rank test says chance is an unlikely explanation. `classify_trend` runs Mann-Kendall (tie and continuity corrected) on the daily mean mood of the last 30 days. With fewer than 7 daily values it returns `not_enough_evidence`. With enough values it returns `rising` (S > 0) or `falling` (S < 0) only if `p < 0.05`, and otherwise `not_enough_evidence`. It also returns n, S, Z, p and the Sen slope, as the optional `trend` object of `GET /v1/mood/trends` (the old `window_days` and `points` fields are unchanged) and in the reasoning trace. For 4,3,3,2,2,3,2 the result is S = -11, Var = 37, Z = -1.64, p about 0.10, so no label, and a test checks it. No smoothing feeds the label. Limits: 7, 0.05 and 30 days are placeholders; "higher mood means better" was confirmed only against the API schema description, and how users read the unlabelled 1 to 5 buttons is UNVERIFIED; no screen shows the label yet; daily means hide changes within a day. (master 3.4, decision 0006 item 5)

**[E] Q75. Why a Bonferroni-style correction for insights, and what are its limits?**
Each user is tested on up to 18 (topic, emotion) pairs (6 topics times 3 difficult emotions). If every pair must clear the same bar, some unrelated pair will clear it by chance, and MindMate would say something the history does not support. So the bar rises with m, the number of pairs that pass the spread gates: the threshold is `1 - (1 - pi_0) / m`, about 0.994 for `pi_0` 0.90 and m = 18. Pairs the user rejected still count in m, so rejecting one insight never lowers the bar for another. On synthetic control users, who have no real pattern (50 per language, `pi_0` 0.90), the first version, which counted days with no correction, gave a false insight to 48/50 (`en`) and 50/50 (`roman_ur`) users (96/100 and 95/100 in the earlier 100 + 100 run). The correction alone gave 10/50 and 9/50, counting messages alone 41/50 and 43/50, and both together 4/50 in both languages, with recall 50/50 in every case. Limits: (1) it is only Bonferroni-style, because `Pi` is a posterior probability of direction and not a p-value, so Bonferroni's family-wise error guarantee does not carry over and we claim none; (2) false insights are not gone: 4/50 control users (95% interval 3.2 to 18.8%) and, among injected users, 5/50 and 8/50 with an insight for a pair that was not injected; (3) message-level counting treats same-day messages as independent, which the generator cannot test; (4) the owner chose this setting after seeing the day-based results on the same generator and seed, so the improvement is not an independent test; (5) `pi_0` is a placeholder and n = 50 gives wide intervals. (master 3.4, 8.10, decision 0006)

**[A] Q76. What did your synthetic evaluation show, and what did it not show?**
Synthetic users have a known truth, so they test whether the gating logic behaves as designed; they cannot say how real people write or feel. The run used 50 injected and 50 control users per language, seed 20260101, policy `pattern-policy-0.2.0`, `pi_0` 0.90, and reports each language separately. Recall was 50/50 in both languages for all four combinations of counting unit and multiplicity setting. Control users with a false insight, for day + none, day + bonferroni, message + none and message + bonferroni (shipped): `en` 48/50, 10/50, 41/50, 4/50; `roman_ur` 50/50, 9/50, 43/50, 4/50. The shipped 4/50 is 8.0% with a 95% Wilson interval of 3.2 to 18.8%, and the full tables for `pi_0` 0.80 to 0.99 are in `docs/eval_reports/synthetic_patterns.md`. What it did not show: anything about real users; Roman Urdu handling, because the two languages differ only by the random seed; same-day mood dependence, because each message's emotion is drawn independently; or weak patterns, because the injected effect is strong (0.8 against base rates of 0.05 to 0.10). The policy values are placeholders and the intervals are wide. (master 8.10)

**[A] Q77. Why are "that's not right" corrections stored on the server?**
A correction must hold for every later message and device, apply to the chat and to the insights list alike, and survive a closed browser. A list kept by the client is lost with its state, and a client could simply leave it out. `POST /v1/insights/{key}/correction` (consent required) writes one row per user and key to `insight_corrections`, with RLS (`auth.uid() = user_id`), cascade from the user, a unique constraint on user and key (so repeating it is idempotent) and a status that can only be `rejected`. No reason is asked for. The key must be `<topic>:<emotion>` with a configured topic and a difficult emotion, otherwise 422. The chat route merges stored corrections with the client's `dismissed_insights`, `GET /v1/insights` recomputes from the evidence on every call, and a rejected key is never returned by either. Export and delete include these rows, and a test shows that a second user sees nothing of the first user's data. Limits: only `rejected` exists (no `user_confirmed` status or confirmation workflow); the frontend has no correction button yet, and the chat client still sends an empty `dismissed_insights` list; the RLS tests ran on an ephemeral Postgres with an auth shim, not on a live Supabase project (UNVERIFIED). (master 3.4, 4.5)

**[E] Q78. How do the frame and the grounding check stop the LLM from stating a cause the user did not state?**
The model is given nothing to infer a cause from, and what it writes is checked against what it was allowed to say. Input: the prompt takes its psychology only from the ReasoningFrame, which holds the strategy, the user's current words (cut to 120 characters), possible feelings labelled unconfirmed, at most one hedged pattern question with 2 to 3 alternative explanations for each concern presented, and `allowed_claims`, the concern labels the reply may mention (one when clear, two when ambiguous, otherwise none). The frame rejects unknown fields, and no stored message text, probabilities or posteriors go into it. Output: `validate_reply(draft, language, frame)` applies the diagnosis, medication and unstated-cause patterns (compiled with `re.DOTALL` so a line break cannot hide a violation) and the grounding checks `ungrounded_claim` (a concern term outside `allowed_claims`), `missing_question` and `missing_alternative`. Failure: a hard violation returns a template at once; a grounding failure gets one stricter regeneration, shared with the repetition guard so a message makes at most two LLM calls, and then a template. A crisis turn builds no frame and calls no LLM. Limits: the check covers the ontology's concern terms and the alternatives' match terms, not every cause that free text could imply; the hard-rule patterns are English and the Roman Urdu lists are empty pending human authoring; the tests use scripted fake LLMs, so the behaviour of a real LLM is UNVERIFIED. (master 3.5, 5.8)

**[C] Q79. What in Phase C is still human-authored or unreviewed, and who has to finish it?**
The product rules say people, not code, write and review anything that names a concern or a crisis, so the code provides loaders, schemas and tests only. These files carry a `PENDING HUMAN REVIEW` header and an empty `reviewed_by`: `config/pattern_topics.yaml` (topic cues), `config/concerns.yaml` (7 non-clinical concerns), `config/alternatives.yaml` (2 to 3 alternatives per concern and language), `config/validator_roman_ur.yaml` (Roman Urdu validator patterns, empty) and `config/emotion_taxonomy.yaml` (Roman Urdu marker words, marker added in task 12). A test fails if any of them loses its marker while `reviewed_by` is empty, and another checks the concern and alternative text against a denylist of condition names. The owner and supervisor must also approve the placeholders in `config/pattern_policy.yaml` (`pi_0` 0.90, 3 topic-days, a 14-day span, 3 non-topic days, Mann-Kendall n 7 and alpha 0.05). Phase C added no crisis lexicon entries, phone numbers, URLs or helpline names. Limits: until a reviewer is recorded, none of this content can be called validated, and the Roman Urdu drafts need a native speaker. (master 2.4, 3.4)

**[C] Q80. Does the reasoning engine work for Roman Urdu users?**
Only partly, and we say so. A pattern needs an emotion for each message, and there is no Roman Urdu emotion model yet. For a Roman Urdu message the classifier raises `ModelNotAvailable`, so confidence is 0.0 and the strategy is `clarify`, and the evidence item is stored with its detected topics but a null emotion distribution. A null distribution never counts as an emotion message or day, so no Roman Urdu pattern insight or concern ranking can appear. Roman Urdu drafts do exist for the topic cues, concern labels, alternatives and the pattern question (all PENDING HUMAN REVIEW), and the validator's Roman Urdu pattern lists are empty. The synthetic evaluation cannot fill this gap: its Roman Urdu rows differ from the English rows only by the random seed. The fix is the Roman Urdu emotion model (roadmap Step 2), then a check on a hand-written Roman Urdu set. (master 2.4, 3.2, 8.10)

---

## 15. Rapid-fire checks (be able to answer in one line)

| Question | Answer |
|---|---|
| Number of core emotions? | 5 |
| English test set size? | 4,404 |
| Temperature value? | 1.706, fitted on validation |
| ECE before and after? | 0.1297 and 0.0234 |
| Weakest class? | anger, F1 0.563 |
| Current clarify threshold? | 0.55 (placeholder) |
| Where is strategy defined? | `backend/config/reasoning_rules.yaml` |
| Where are dialogue acts defined? | `backend/config/dialogue_acts.yaml` |
| How many tables, all with RLS? | 11 (9 from the first migration, plus `evidence_items` and `insight_corrections`) |
| Backend tests passing? | 749 (frontend 435), recorded at the checkpoint `ec26418` |
| Where are the pattern thresholds? | `backend/config/pattern_policy.yaml` (`pattern-policy-0.2.0`), all placeholders |
| Control users with a false insight, shipped settings? | 4/50 per language (synthetic, 50 injected + 50 control users per language, `pi_0` 0.90) |
| Smallest history for a mood trend label? | 7 daily values and `p < 0.05` (placeholders) |
| What does the LLM receive about the user's psychology? | only the ReasoningFrame |
| Is Urdu script supported? | No, out of scope |
| Does the LLM decide safety? | No, never |
| Frontend entry JS before and after splitting? | 722,492 B to 60,496 B (decision `0007`) |
| Initial JS and its target? | 471,317 B (about 157 kB gzip) against a 130 kB target; budget 518,000 B |
| Screenshot captures? | 88, all `ok` (themes, languages, phone and desktop) |
| Roman Urdu UI keys awaiting human review? | 247 |

---

## 16. The finished frontend and what it does and does not show

**[B] Q81. Why this design language and these fonts?**
The app is for people who may be tired or upset, so Check-in shows no streak, day count, praise or emoji (a test checks this). Two themes, Dawn (light) and Dusk (dark), follow the phone until the user chooses. Assistant replies and insight cards use Literata, a serif, so they read like a note, and the interface and the user's own words use Atkinson Hyperlegible Next, which is built for legibility and which we also wanted for Roman Urdu readers. Both are self-hosted, so no request goes to a font service, and together they are four files of 70,692 bytes. Colours come from tokens, and a test fails if a hard-coded colour appears. The fonts are our choice from the design spec; Fraunces was left open as an alternative (decision `0007`). We did not test the fonts with real users.

**[I] Q82. How did you check accessibility, and what did you not check?**
Checked: a test on every screen for landmarks, one h1 that receives focus after navigation, named controls and live regions; keyboard tests for the disclosure, the dialog and the mood scale; reduced motion; and an automated run over 88 captures for text contrast, targets under 24 by 24 pixels and horizontal overflow. Not checked: focus-indicator contrast, 200% text size and 320 px width (criteria 29.3 and 29.6 have no test), and no screen reader was used by anyone (UNVERIFIED). So we claim "checked with tests and a harness", not "accessible" and not "WCAG compliant". (`docs/eval_reports/frontend_traceability.md`, requirement 29)

**[I] Q83. Why code splitting, and what are the numbers?**
Before splitting, one 722,492-byte file loaded everything. Routes, the chart and the Supabase client now load on demand, and the entry file is 60,496 bytes at the checkpoint. The initial load (entry plus preloaded files) is 471,317 bytes, about 157 kB gzip, which is above our 130 kB target. It rose from 402,292 bytes when the motion features had to go into first paint after the visibility bug below; the owner approved a budget of 518,000 bytes and decision `0007` records the reason. The budget check reads raw bytes, so the gzip figure is an estimate, not a measurement by that script.

**[A] Q84. Explain the crisis path end to end. Why is help available outside login and consent?**
Safety runs first on the normalised message. On a match the backend returns pre-written text, loads the active rows of `crisis_resources` and never calls the LLM. The reply carries a structured `crisis` object, and the frontend container shows that text and one card per real resource, never an insight or an explanation. Separately, `GET /v1/crisis-resources` needs neither login nor consent, so the Help now link works for someone who has not yet signed in or who declined consent; a person in distress should not meet a gate. It is limited to 10 requests a minute per IP and cacheable for 300 seconds. Honest limits: no migration inserts a helpline and the lexicon file is absent, because people must write and verify them, so today nothing triggers and no helpline appears. The frontend loader with a 60-second cache, a stale fallback and a 503 answer is not built. (master 4.1.1; diagram D10)

**[A] Q85. How do you keep the mocks honest?**
The backend exports an OpenAPI snapshot, a backend test fails if the committed snapshot differs from the code, and frontend tests validate the base handlers, the sample handlers, the chat reply fixtures and the request bodies against that snapshot, reporting missing, unexpected and mistyped fields with their paths. Production builds start no mock worker, and `check-dist.mjs` fails the build if a mock file is in `dist`. Limit: the contract check covers shape, not behaviour, and the frontend scripts have no tests of their own.

**[A] Q86. What did the screenshot harness catch that the tests missed?**
`MotionProvider` was not mounted, so assistant replies, insight cards and crisis cards stayed invisible. The unit tests rendered the components without the animation features and passed. Looking at the captures exposed it, and commit `312c83d` fixed it. The lesson is that tests prove what we thought to assert. The harness checks contrast, target size, overflow, layout shift and console errors; it cannot judge whether wording is kind.

**[I] Q87. What is still human-authored, and who has to do it?**
The crisis lexicon and the `crisis_resources` rows (team and supervisor, by product rule), the reasoning content drafts (topic cues, concerns, alternatives, Roman Urdu validator patterns), and a reviewer for the 247 Roman Urdu interface keys (`docs/roman_urdu_ui_review.md`). The code provides loaders, schemas and tests only, and we did not generate crisis phrases or helplines.

**[I] Q88. What happens if the AI provider is down?**
The chain tries Cloudflare Workers AI, then the OpenRouter free models, then safe templates (decision `0003`). The user gets a reply either way, and the crisis path does not use the LLM at all. Live Cloudflare behaviour is UNVERIFIED because no credentials were configured; OpenRouter free models returned 429 and 404 in a December 2026 probe. Template replies are less personal, which we state openly.

**[E] Q89. What does the evaluation show and not show?**
Shows: on the frozen English test set, accuracy 75.8% and macro-F1 0.710 with intervals, calibration that cut ECE from 0.130 to 0.023, statistics that reproduce hand-computed values, pattern logic that behaves as designed on seeded synthetic users, 749 backend and 435 frontend tests at the checkpoint, and 88 clean captures. Does not show: any Roman Urdu performance, behaviour on real users, safety recall, conversation quality with a real LLM, user benefit, or usability. We report per language and never pool them. (master 8.9)

**[C] Q90. What is the biggest limitation, and what would you do next?**
In our view it is that Roman Urdu has no emotion model yet, although it is half of the product promise: a Roman Urdu message always gets the "clarify" strategy and no pattern insight. Next: convert the model in Colab, evaluate it on an independent hand-written set, tune the threshold on validation data, then have people supply the crisis content and review the Roman Urdu text. After that, a run of the whole app against a live Supabase project.

**[I] Q91. Did you test every requirement? What did your traceability report find?**
No, and we wrote the report to find that out. `docs/eval_reports/frontend_traceability.md` maps requirements 1 to 31 to tests by reading them, not by measuring coverage. It lists criteria with no test, criteria the code does not meet (the crisis loader, gzip budget measurement and manifest, `tsconfig.test.json`), and two tests that contradict their criterion (9.5 and 25.7). We would rather tell you than have you find it.

**[I] Q92. Why does "Why this reply?" show no confidence number, and why is the chat kept only in memory?**
A raw number or label invites the reader to treat a guess as a fact, so the panel uses plain hedged words, and tests check that it shows no raw label or digits and nothing at all on a crisis reply. The chat session lives in memory only, is cleared on sign-out and account deletion, and a test checks that nothing but the crisis cache and a few preference keys is written to browser storage. The server stores the conversation, which the user can export and delete.
