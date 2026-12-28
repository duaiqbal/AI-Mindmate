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
Rule-based reasoning within one conversation: nuances from a feeling taxonomy, a strategy from the emotion and its confidence, a dialogue act from the conversation state, a recurring topic-and-feeling pattern from at least two user turns (offered as a question with the user's own words as evidence), and a gentle challenge to all-or-nothing statements. It does **not** yet reason across sessions: login and storage now exist, but no evidence is stored and the reasoning engine (Phase C) is not built. (master 3.4)

**[A] Q27. How will you detect a pattern without inventing one?**
Planned Beta-Binomial model: for a topic and an emotion, count topic-days and how many carried that emotion, compare with non-topic days, and show an insight only if `P(rate on topic days > rate otherwise) >= pi_0` with at least 3 topic-days over 2 or more weeks. The result can be explained as "based on these entries", and the user can reject it. (master 3.4)

**[E] Q28. Why Mann-Kendall for mood trends instead of linear regression?**
Mood ratings are ordinal (1-5), few, and not normally distributed. Mann-Kendall is non-parametric: it counts how often later values are higher or lower than earlier ones, with a correction for ties. For example 4,3,3,2,2,3,2 gives S = -11, Var = 37, Z = -1.64, p about 0.10, so we would say "not enough evidence yet" rather than "your mood is falling". It is planned, not implemented. (master 3.4)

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
The frontend sends the message and the last 10 turns. The API validates the request. The pipeline then:
1. normalises the text and identifies the language;
2. checks for crisis (on a match it returns a fixed reply, with no LLM call);
3. predicts emotion on the raw text with a calibrated confidence;
4. tags nuances;
5. chooses a strategy from the YAML table;
6. looks for patterns;
7. chooses a dialogue act;
8. builds a prompt with the user text in untrusted blocks;
9. calls the LLM;
10. validates the reply and regenerates once if it is repetitive or asks an uninvited mood question;
11. returns the reply with its strategy, emotion, confidence and dialogue act. (master 2.3, diagram D2)

**[A] Q43. Why does the emotion model get raw text while safety gets normalised text?**
The model was evaluated on raw text, so feeding normalised text (lowercased, punctuation stripped) would be train/serve skew. Safety and nuance matching use keyword lists, which work better on normalised text because spelling variants are unified.

**[A] Q44. Describe your database design.**
Supabase Postgres with 9 tables, row-level security on all of them (`auth.uid() = user_id`), and cascade delete from the auth user. It is tested on an ephemeral Postgres. The app connects to it through `PostgresRepository`, which drops to the `authenticated` role and sets the verified user id for each operation so RLS applies. The in-memory store is only a development fallback. No live Supabase run is recorded (UNVERIFIED). (master 4.5)

**[E] Q45. Why row-level security instead of checks in application code?**
With RLS the database itself refuses another user's rows, even if application code has a bug. Combined with querying using the user's own token, a missing check in the API cannot leak data. Application checks alone fail silently when someone forgets one.

**[C] Q46. Is your backend finished?**
Partly. Phase B is done: the API verifies Supabase JWTs (ES256 and RS256 only), stores data per user with RLS, enforces consent and rate limits chat. Not done: memory tiers, the reasoning engine, the crisis content, and a live Supabase test (UNVERIFIED). (master 4.7)

---

## 8. LLM integration

**[B] Q47. Which LLM do you use?**
Free open-weight Gemma models behind one gateway. Order: Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it` first, then the OpenRouter free chain (`google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `z-ai/glm-5.3:free`), then safe templates. The live Cloudflare call has not been run yet (UNVERIFIED). Recorded in `docs/decisions/0001-llm-provider.md` and `docs/decisions/0003-free-llm-providers.md`. (master 3.10)

**[I] Q48. Why not just let the LLM do everything?**
Because the LLM could diagnose, invent causes, ignore uncertainty, or fail at safety. In MindMate it is step 9 of 11 and only writes the wording; safety, emotion, strategy and the dialogue act are decided by our own modules, and its output is validated afterwards. With no LLM at all, the pipeline still returns safe replies.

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
Three ways: it runs first and returns a fixed response on a match without calling the LLM; its package cannot import the LLM module, enforced by `test_safety_no_llm_import.py`, which parses the code; and its content (phrases, helplines) is human-written data, not model output. (master 5.6)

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

(master 2.4, 10.5)

---

## 12. Testing, evaluation and results

**[B] Q65. How do you test the system?**
383 backend tests (unit, API, database with live Postgres for row-level security, an architecture test for safety independence) and 48 frontend tests (latest run at commit `6ecea69`), plus an offline harness of 16 scripted conversations. (master 8.1)

**[I] Q66. What exactly can you claim from your results?**
English accuracy 0.7575 (0.7446-0.7699), macro-F1 0.7104 (0.6889-0.7308) on 4,404 frozen test messages; calibration error reduced from 0.130 to 0.023; about 19 ms median latency on one laptop; and that the specified rules hold in tests. Nothing about Roman Urdu, safety recall, real conversation quality or user benefit. (master 8.9)

**[A] Q67. What is your planned ablation study?**
Four configurations on a fixed prompt set: A0 plain LLM; A1 adding safety; A2 adding emotion and the uncertainty gate; A3 the full pipeline. Compare forbidden-reply rate, unsupported-claim rate, clarify rate, human ratings and latency. It shows what each layer contributes. (master 8.8)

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
In order: the LLM provider fix and Roman Urdu emotion; the human-written safety content; memory tiers and a live Supabase test (login and persistence are already built); reasoning on stored evidence; then evaluation. RAG, a distortion tagger and voice are optional extras only after that. (roadmap)

---

## 14. Rapid-fire checks (be able to answer in one line)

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
| How many tables, all with RLS? | 9 |
| Backend tests passing? | 383 (frontend 48) |
| Is Urdu script supported? | No, out of scope |
| Does the LLM decide safety? | No, never |