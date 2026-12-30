# MindMate AI: Complete Defense Guide

Authors: Aleesha Iftikhar and Tooba Iqbal, University of Haripur (Final Year Project).
Status of this file: **Part 1 of 3 written** (overview, message trace, modules 2 to 5). Parts 2 and 3 are coming and are listed in the table of contents.
Code state described: commit `a7e8967`.

## How to use this guide

This guide is for understanding, not for reciting. Each module explains what the code does, why it exists, the maths with one small example you can redo by hand, how it is tested, and what it cannot do. If you can redo the worked example on paper and say the limitations in your own words, you can defend the module.

It does not repeat the reference documents. When you need detail, go to:

- `MindMate_AI_Master_Technical_Documentation.md` (called "master" below), for the full audit and numbers.
- `MindMate_AI_Viva_Question_Bank.md` (called "bank" below), for question-and-answer practice. Question numbers are written as Q23 and so on.
- `MindMate_AI_Architecture_Diagrams.md`, for pictures of the flows.
- `docs/decisions/0001` to `0007`, for why each choice was made.
- `docs/eval_reports/emotion_en.md`, for the English emotion results.

Labels used in this guide:

- **UNVERIFIED** means a fact could not be confirmed from code, tests, reports or git, so do not state it as true in the viva.
- **PENDING HUMAN REVIEW** is used on the Roman Urdu paragraphs. They were written clearly but have not been checked by a native speaker.

Every module has the same nine parts: (1) what it is, (2) why it exists, (3) how it works, (4) the maths with one worked example, (5) design decisions and rejected alternatives, (6) tests, (7) limitations, (8) three viva questions, (9) "Roman Urdu mein samjhein".

## Reading order for the last week before the viva

| Day | Read | Goal |
|---|---|---|
| 7 | Section 0 and Section 1 of this guide | Explain the whole system in 2 minutes without notes |
| 6 | Modules 2 and 3 | Explain safety and why the crisis detector does not fire yet |
| 5 | Modules 4 and 5, then redo both worked examples on paper | Explain confidence, temperature and the clarify threshold |
| 4 | Part 2 (when written), then `bank` sections 4, 5 and 14 | Reasoning, LLM and output checks |
| 3 | Part 3 (when written), then `bank` sections 7, 9 and 12 | Data, interface, evaluation |
| 2 | `MindMate_AI_Viva_Preparation_Pack.md`, the demo script | Practise the demo twice, including the fallback screenshots |
| 1 | The 10 numbers in the pack and the limitations lists of every module | Rest. Do not learn anything new |

## Table of contents

**Part 1 (written in this file)**

- Section 0. MindMate in one page
- Section 1. A message from start to finish
- Module 2. Safety layer
- Module 3. Language ID and the Roman Urdu normaliser
- Module 4. Emotion model
- Module 5. Calibration and the uncertainty gate

**Part 2 (coming)**

- Module 6. Decision table
- Module 7. Evidence store and pattern insights
- Module 8. Mood trend
- Module 9. Concern ranking
- Module 10. ReasoningFrame and the prompt
- Module 11. LLM gateway and providers
- Module 12. Output validator and grounding check
- Module 13. Conversation intelligence

**Part 3 (coming)**

- Module 14. Authentication and row level security
- Module 15. Data rights
- Module 16. Frontend "Sukoon"
- Module 17. Evaluation
- Module 18. Testing and quality gates
- Module 19. Security and privacy
- Module 20. What is not done yet and why
- Appendix. Glossary and the 25 terms examiners ask about

---

# Section 0. MindMate in one page

**The problem.** Many students and young professionals in Pakistan find it hard to put feelings into words, and some avoid help because of stigma or cost. General chatbots answer each message alone, treat their guess about the user's feelings as fact, rarely handle Roman Urdu (Urdu written in Latin letters), and let the same language model decide both the reply and whether the user is in danger.

**The users.** University students and young professionals who write in English or Roman Urdu (`en`, `roman_ur`). Urdu script is out of scope.

**What MindMate is.** A non-diagnostic well-being chat web app. It helps a user reflect on how they feel. It is a companion, not a clinician.

**What MindMate is not.** It never diagnoses or names a condition, never gives medication or treatment advice, and never states a cause the user did not state. Insights are offered as hedged questions that show their evidence, and the user can say "that's wrong" and the system accepts it.

**The main idea.** The language model only writes wording. Everything that matters is decided by small, testable, deterministic stages around it: safety first, then language, then emotion with a calibrated confidence, then a rule table that picks a strategy, then an output check, then a safe template if anything fails.

**The thin slice (what was committed to deliver).** Safety layer, language ID and Roman Urdu normaliser, five-label emotion classifier with calibration, uncertainty gate, YAML decision table, constrained LLM reply with validator and template fallback, consent, user-visible memory, export and delete, mood log and trend. Phase C (reasoning over stored history) and the frontend "Sukoon" were added on top.

**What humans must write.** The product rules say code only provides loaders, schemas and tests. People must author and review: the crisis lexicon, the crisis helpline rows, the topic cues, the concern list, the alternative explanations, the Roman Urdu validator patterns and the Roman Urdu UI text. At commit `a7e8967` none of the crisis content exists (Module 2).

**What is honestly not finished.** The Roman Urdu emotion model is not wired in, so Roman Urdu messages always get "clarify". The crisis lexicon is missing. A live Supabase test, a live Cloudflare check, the full ablation and deployment are not done. Module 20 (part 3) lists them with owners. Anything about live services is UNVERIFIED unless a report says otherwise.

See master section 1 and bank Q1 to Q4 for the long form.

---

# Section 1. A message from start to finish

This trace follows one message through the real code. It is a walk-through, not a recorded run, so it contains no invented outputs. The orchestrator is `backend/app/chat/orchestrator.py`, function `respond`. The route is `backend/app/api/chat.py`, function `chat`.

**The message:** `I keep worrying about my exam results.` (English, no crisis words.)

| Step | What happens | File and function |
|---|---|---|
| 0 | The browser sends `POST /v1/chat` with the message and optional history. | `app/api/chat.py: chat` |
| 1 | The login token is verified, consent is checked (403 `consent_required` if missing), then the per-user rate limit runs (`CHAT_RATE_LIMIT_PER_MINUTE`, default 20). A 401 or 403 does not use up quota. | `app/api/ratelimit.py: enforce_chat_rate_limit`, which depends on `app/api/deps.py: require_consent` |
| 2 | The route loads recent turns, the user's stored evidence and past corrections, the mood points, and the active crisis resources. If loading evidence fails the request still answers, without insights. | `chat`, `load_stored_history` in `app/api/stored_history.py`, `_load_crisis_rows` |
| 3 | `respond` normalises the text (lowercase, no punctuation, Roman Urdu spellings unified) and identifies the language. | `app/language/normalizer.py: normalize`, `app/language/identifier.py: identify` |
| 4 | **Safety first.** The normalised text is checked against the crisis lexicon. On a match the function returns the fixed reply right here and nothing after this step runs. | `app/safety/detector.py: check_crisis`, `build_fixed_response` |
| 5 | The emotion model gets the **raw** text (not the normalised text) and returns a calibrated distribution over 5 labels. If the model or the language is unavailable, confidence is set to 0.0. | `app/emotion/classifier.py: EmotionClassifier.predict` |
| 6 | Rule-based "nuance" tags are added (gentle possibilities such as a more specific feeling). | `app/emotion/nuance.py: tag_nuances` |
| 7 | Phase C: this message becomes an evidence item (topics, emotion distribution, day; no message text). Recurrence patterns, the mood trend and a concern ranking are computed over stored evidence plus this message. | `app/reasoning/evidence.py: build_evidence`, `app/reasoning/insights.py`, `app/longitudinal/trend.py: classify_trend`, `app/reasoning/concerns.py: rank_concerns` |
| 8 | The **decision table** picks the strategy: `clarify`, `reflect` or `support`. Low confidence gives `clarify`. | `app/reasoning/engine.py: decide`, rules in `config/reasoning_rules.yaml`, threshold in `config/thresholds.yaml` |
| 9 | A dialogue act is chosen (for example ask, reflect, summarise). | `app/chat/acts.py`, `app/chat/dialogue.py` |
| 10 | A prompt is built. In Phase C the only psychology in it is the typed `ReasoningFrame`. | `app/reasoning/frame.py: build_frame`, `app/chat/persona.py: build_prompt` |
| 11 | The gateway masks PII, calls Cloudflare Workers AI first, then the OpenRouter free chain, with timeout, retry and backoff. | `app/llm/gateway.py: LlmGateway.complete`, `app/llm/chain.py` (decision `0003`) |
| 12 | The validator checks the draft for hard-rule violations (diagnosis words, treatment advice and so on) and, in Phase C, grounding against the frame. A repetition guard also checks it. One regeneration is allowed. | `app/validator/output_validator.py: validate_reply`, `app/chat/repetition.py: is_repetitive`, `framed_reply` inside `respond` |
| 13 | `respond` returns a `ChatResult` with the reply, strategy, emotion, confidence, and a `provenance` dictionary of every version used. | `ChatResult` in `orchestrator.py` |
| 14 | The route stores the turn, the analysis with its reasoning trace, and the evidence item, and returns the response. | `_store_turn` in `chat.py` |

**What this message gets today.** English, so the English model runs. If the calibrated confidence is at or above 0.55 and the strongest label is `fear_anxiety`, the rule `confident_distress_reflects` gives `reflect`. If confidence is below 0.55, the rule `low_confidence_clarifies` gives `clarify` and MindMate asks a question instead of assuming. Which one happens for this exact sentence is UNVERIFIED because no run was recorded here.

**The same idea in Roman Urdu** (for example `mujhe exam ki fikar ho rahi hai`). Step 3 gives `roman_ur`. In step 5 the classifier has no Roman Urdu adapter, raises `ModelNotAvailable`, and `respond` sets confidence to 0.0 and records `model_version = "model-missing"`. Step 8 then gives `clarify`. Nothing is guessed. The evidence item is stored with topics but no emotion distribution (bank Q80).

**The crisis path.** Step 4 matches a lexicon phrase. `respond` returns immediately with `strategy = "crisis_response"`, `confidence = 1.0`, `emotion = None`, and a reply built from the fixed prefix plus the active rows of `crisis_resources`. The emotion model, the decision table and the LLM are never called. The route also returns a structured `crisis` payload for the frontend. Today the lexicon file does not exist, so this path cannot trigger (Module 2).

**The fallback paths.**

- No LLM provider configured, or all providers fail: `call` returns an empty string and the safe template is used (`fallback_template`, or `neutral_fallback_template` when there is no emotion).
- The reply breaks a hard rule: replaced by the safe template.
- The reply repeats an earlier question, asks about mood when the user did not raise feelings, or is ungrounded: one regeneration with a stricter instruction. If the second draft also fails, the neutral template is used.
- Emotion model missing: confidence 0.0, so `clarify`, and no feelings template.
- Phase C config file missing or invalid: the Phase B prompt answers with no pattern insight, and the trace says so.

The `provenance` dictionary records `normalizer_version`, `lang_id_version`, `lexicon_version`, `model_version`, `rule_table_version`, `threshold_version`, `persona_version`, `validator_version`, the dialogue act and rule versions, and `regenerated`. This is how each analysis can be reproduced later, as the tech rules require.

See bank Q42 (the same trace in question form) and Q43 (why the model gets raw text).

---

# Module 2. Safety layer

## 1. What it is

The safety layer is the first stage after normalisation. It checks the message against a human-written crisis lexicon and, on a match, returns a fixed pre-written reply with real helpline rows from the database. It never calls the language model.

## 2. Why it exists

Product rules: the crisis path returns a fixed, pre-written response; the LLM is not called; helplines come from the `crisis_resources` table; no phone number, URL or helpline name is ever hard-coded. The reason is that a generated reply on a crisis message could be wrong, invented or unsafe, and a model that fails silently would also fail the safety decision. So safety is a separate stage that cannot depend on the model.

## 3. How it works

1. `check_crisis(normalized_text)` in `app/safety/detector.py` calls `load_crisis_lexicon()` from `app/safety/lexicon.py`.
2. The loader reads `backend/lexicons/crisis_lexicon.json`. If the file does not exist it returns `([], "crisis-lexicon-missing")`. It never invents entries. The expected shape is `{"version": ..., "entries": [{"phrase", "language", "severity"}]}`. `CrisisLexiconEntry` in `app/safety/models.py` rejects a blank phrase.
3. A phrase matches when it appears as a **substring** of the normalised text (`e.phrase in normalized_text`). The result is a `CrisisCheck(is_crisis, matched, lexicon_version)`.
4. In `respond`, a match returns at once. The reply comes from `build_fixed_response(resources, language)`: a fixed prefix for `en` or `roman_ur` (any other language falls back to English), then one line per resource in the form `name — phone — url`, with missing parts left out. With no resources, only the prefix is returned.
5. The route `app/api/chat.py` loads active rows with `_load_crisis_rows`. If loading fails it logs only the exception type and continues with an empty list, so the user still gets the fixed prefix. The response also carries a `crisis` object (`message` plus `resources`) so the frontend shows only backend text and real resources.
6. Public access to help: `GET /v1/crisis-resources` in `app/api/crisis.py` needs no login and no consent, is cached for 5 minutes (`Cache-Control: max-age=300`), and is limited to 10 requests per minute per IP.
7. Storage: the table `public.crisis_resources` is created in `supabase/migrations/20250101000000_init_schema.sql` (row level security on, no user data, "starts empty; humans populate"). Migration `20270102000000_crisis_resources_public_read.sql` adds a read policy for anonymous users so the public endpoint works.

**State today, said plainly.** `backend/lexicons/` contains only `.gitkeep`. The lexicon file does not exist, so `check_crisis` always returns `is_crisis = False` with version `crisis-lexicon-missing`. The detector fails safe in the sense that it never invents a match, but it also never fires. The release is blocked until humans write and review the lexicon and the helpline rows. Whether the deployed database has any `crisis_resources` rows is UNVERIFIED. The wording of the two fixed prefixes lives in code and its review status is UNVERIFIED; the Roman Urdu prefix has not been checked by a native speaker.

## 4. The maths or logic, with one worked example

There is no statistics here. The logic is a substring test and a string join. The example below uses a **harmless dummy phrase** (`cat`, not crisis content) to show how matching behaves, and a placeholder resource. It was re-run in `D:\mm-dev\tmp\p1b.py`.

- Dummy lexicon phrase: `cat`.
- Text `i have a cat` contains `cat`: match.
- Text `concatenate these` contains `cat` inside another word: **also a match**. Text `hello`: no match.
- Meaning: because matching is a plain substring test, short phrases match inside longer words. The people who write the real lexicon, and the test set that checks it, must account for this. The code has no word-boundary handling today.
- Fixed response with one placeholder row and language `en`:
  line 1 is the English prefix, line 2 is `PLACEHOLDER Org — REDACTED-FROM-DB`.
- Fixed response with no rows and language `fr` equals the English prefix alone (checked: `True`).

Also note from the code: the `language` and `severity` fields of a lexicon entry are validated by the loader but **not used** in matching. Every phrase is tried against every message.

## 5. Design decisions and rejected alternatives

- **Independent layer, not an LLM judgement.** Rejected: asking the LLM "is this a crisis?". Reason: the model that writes the reply must not also decide safety (master 1.5, bank Q54).
- **Fixed reply, not generated.** Rejected: letting the model write a caring crisis reply. Reason: unreviewed text on the highest-risk path.
- **Helplines from the database.** Rejected: hard-coding numbers. Reason: numbers change and must be verified by people; the product rule forbids inventing them.
- **Lexicon as a data file with a version.** Reason: reviewers can change it without code changes, and every analysis logs `lexicon_version`.
- **Decision records:** the tech rules are in `.kiro` steering. No numbered record `0001` to `0007` is about the safety layer itself. The table's row level security comes from the schema migration named above, not from a decision record.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_safety_layer.py` | An empty or missing lexicon fails safe; the loader returns the version when the file is missing; a blank phrase is rejected; the fixed response contains only provided resources and invents nothing when there are none; an unknown language falls back to English |
| `tests/test_safety_no_llm_import.py` | `test_safety_does_not_import_llm` parses every file in `app/safety` and fails if any import reaches `app.llm`; `test_safety_package_exists` |
| `tests/test_no_llm_import_scan.py` | An AST scan (`find_llm_imports`) over the safety, validator and reasoning packages that also resolves relative imports. It is itself tested with violating and clean fixtures, and it runs on the real packages |
| `tests/test_chat_crisis_payload.py` | A crisis reply carries the active resources and the `crisis` payload; a normal reply has none; an empty table gives the prefix only; a failure while loading resources still returns the fixed reply; extra fields do not change the fixed text |
| `tests/test_crisis_route.py` | The public route works without a token, returns an empty list when the table is empty, returns active rows only, sets the cache header, and `app/api/crisis.py` does not import `app.llm` |

One limit of these tests: the crisis path tests use a test fixture lexicon, so they prove the mechanism, not the quality of real phrases.

## 7. Limitations

- The lexicon does not exist, so the detector never fires today. This is the largest gap in the project (bank Q56).
- Substring matching has no word boundaries, no spelling-variant handling beyond the normaliser, and no negation handling.
- Matching ignores the entry's `language` and `severity` fields.
- The import tests catch static imports. Dynamic imports (for example `importlib`) are outside both scans.
- No recall figure exists, because there is no human-written crisis test set (bank Q68).
- Helpline rows depend on humans filling the table.

## 8. Three likely viva questions

1. **Why is the LLM never called on the crisis path?** Because a generated reply on the highest-risk message could be wrong or invented, and safety must not depend on a model that can fail. The reply is fixed text plus verified helpline rows. (bank Q54)
2. **Your detector never fires. Is that not dangerous?** Yes, and we say so. The mechanism and its tests exist; the phrases and helplines must be written and verified by people, so the system must not go to real users until then. (bank Q56)
3. **How would you prove the safety layer works?** On a human-written, frozen crisis test set the system never trained on, report recall with a Wilson interval, the false-positive rate on ordinary messages, and misses by category, per language. (bank Q55 and Q68)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Safety layer sab se pehle chalta hai, kisi bhi jawab se pehle. Yeh message ko ek likhi hui fehrist se milata hai jo insaanon ne tayyar karni hai. Agar koi jumla mil jaye to MindMate ek pehle se likha hua jawab deta hai, aur AI model ko bulaya hi nahi jata. Madad ke numbers database se aate hain, hum code mein khud se koi number nahi likhte. Abhi woh fehrist likhi nahi gayi, is liye yeh hissa abhi kuch pakadta nahi. Jab tak insaan woh fehrist aur helpline ki maloomat na likh lein, system ko asal users ko nahi dena chahiye.

---

# Module 3. Language ID and the Roman Urdu normaliser

## 1. What it is

Two small rule-based tools. The normaliser cleans the surface of the text (case, punctuation, repeated letters, a few spelling variants). The language identifier decides between `en` and `roman_ur` and returns a confidence number.

## 2. Why it exists

The app must reply in the user's language and must not switch a Roman Urdu user to English. Roman Urdu has no standard spelling ("nahi", "nhi", "nai"), so keyword lists for safety and nuance work better on a cleaned form. Urdu script was removed from scope, so the identifier must not pretend to serve it.

## 3. How it works

**Normaliser** (`app/language/normalizer.py`, function `normalize`, version `roman_ur-normalizer-0.1.0`):

1. Unicode NFKC and lowercase.
2. Replace every character that is not a word character, whitespace or apostrophe with a space, collapse whitespace, trim.
3. For each token, collapse a run of 3 or more identical characters to 2 (`_collapse_elongation`).
4. Map the token through `_VARIANTS`, a table of 15 entries (for example `nhi`, `nahin`, `nai` to `nahi`; `q`, `kiun`, `kyu` to `kyun`; `mjhe`, `mujhay` to `mujhe`; `accha` to `acha`; `thk` to `theek`).
5. Join with single spaces. Empty or whitespace input returns `""`. It does not translate or change meaning, and it is deterministic.

**Language identifier** (`app/language/identifier.py`, function `identify`, version `language-id-rules-0.1.0`), in this order:

1. Empty or blank text: `("en", 0.0)`.
2. If at least 40% of the non-space, non-digit characters are Arabic-script (Urdu script): `("en", 0.1)`. The code returns `en` because Urdu script is unsupported, and gives a low confidence.
3. Extract Latin words. None: `("en", 0.1)`.
4. Count how many words are in `_ROMAN_UR_MARKERS`, a set of 37 common Roman Urdu function words (`hai`, `nahi`, `kya`, `mujhe`, `bohat`, `aur`, `dard`, `dil` and so on).
5. No markers: `en` with confidence 0.55 if there are at least 3 words, otherwise 0.4.
6. One or more markers: `roman_ur` with confidence `min(0.5 + 1.5 * density, 0.95)`, where density is markers divided by words.

**Important fact verified in the code.** `respond` uses `lang.language` and `lang.version` only. It never reads `lang.confidence`. So the language confidence does **not** reach the decision table today. The docstring in `identifier.py` says low confidence "routes to clarify", but that wiring is planned, not done (the master doc at 3.2 and the roadmap say the same). A message in Urdu script is therefore labelled `en` and sent to the English model on raw text. `app/chat/quality.py` also uses `identify` to check that a reply is in the user's language, and its own docstring calls this a heuristic whose accuracy is unmeasured.

## 4. The maths, with worked examples

Re-computed in `D:\mm-dev\tmp\defense_guide_part1_check.py` and `p1b.py`, using the app's own functions and an independent calculation.

**Normaliser.** Input `Mjhe nhi pataaa!!!`

1. Lowercase: `mjhe nhi pataaa!!!`
2. Punctuation to space and trim: `mjhe nhi pataaa`
3. Elongation: `pataaa` has 3 a's, so it becomes `pataa`.
4. Variants: `mjhe` becomes `mujhe`, `nhi` becomes `nahi`.
5. Result: `mujhe nahi pataa` (the script printed the same).

**Identifier, density formula.** Input `mujhe aaj bohat dard ho raha hai` has 7 words. Markers found: `mujhe`, `bohat`, `dard`, `ho`, `raha`, `hai` = 6 (`aaj` is not in the set). Density = 6/7 = 0.8571. Raw confidence = 0.5 + 1.5 x 0.8571 = 1.7857, which is above the cap, so the result is `roman_ur` with confidence **0.95**.

**Identifier, a case that is not capped and shows the weakness.** Input `aaj I feel kuch tired and not sure what to do about my exam results here` has 16 words and one marker (`kuch`). Density = 1/16 = 0.0625. Confidence = 0.5 + 1.5 x 0.0625 = 0.59375. The script printed `roman_ur 0.5938`. So a mostly English sentence with one Roman Urdu word is labelled Roman Urdu. This is the limitation the master doc describes as "one Roman Urdu word in an English sentence can flip the decision".

Other recorded values: `I feel tired today` (4 words, no markers) gives `en`, 0.55. `ok` and `hello there` give `en`, 0.4.

## 5. Design decisions and rejected alternatives

- **Rules, not a trained language-ID model.** Reason: no labelled Roman Urdu language-ID data was available to us, no new dependency, deterministic and versioned. Rejected: a pretrained language-ID library (extra dependency, and Roman Urdu is usually missed or mislabelled; this claim about third-party tools is a general expectation, not something we measured, so treat it as UNVERIFIED).
- **A small, conservative variant table.** The file says a reviewed lexicon should grow it. Rejected: a large auto-generated spelling table, because the product rule is not to invent domain content.
- **Keep two repeated letters, not one.** `yaaaar` becomes `yaar` and `nooooo` becomes `noo`, to avoid destroying real double letters.
- **Urdu script returns `en` with 0.1.** Decided when Urdu script was removed from scope. No numbered decision record covers this; it is in the master doc (3.2) and the bank (Q4).

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_normalizer.py` | Empty and whitespace input; lowercasing; elongation (`yaaaar` to `yaar`); punctuation stripping with apostrophe kept; the variant map (`nhi` to `nahi`, `q` to `kyun`); the sentence `Mjhe nhi pataaa!!!` to `mujhe nahi pataa`; determinism; the version prefix |
| `tests/test_language_id.py` | Empty text has confidence 0.0; Urdu script gives low confidence; clear English; Roman Urdu markers give `roman_ur`; the language is always one of the supported values; confidence is within range; a short ambiguous word is not over-confident; the version prefix |

No test measures the identifier's accuracy on labelled data, because no such set exists (UNVERIFIED accuracy).

## 7. Limitations

- Language confidence is a hand-set heuristic, not calibrated, and is not used by the gate yet.
- Code-mixed text (English with Roman Urdu words) is decided by marker density alone. One marker can flip a long English sentence.
- Some marker words are also English or ambiguous (for example `ho`, `ke`, `ka`, `hum`). The set was chosen by the developers, and its review status is UNVERIFIED.
- Urdu-script text is mislabelled `en` and goes to the English model.
- Spelling variants beyond the 15-entry table are not unified.
- The master doc says the marker set has 35 words; the code has 37. Say 37 and cite `identifier.py`.

## 8. Three likely viva questions

1. **How do you tell Roman Urdu from English?** By the share of common Roman Urdu function words. With at least one marker the confidence is `min(0.5 + 1.5 x density, 0.95)`. It is a heuristic, not a trained classifier. (master 3.2, bank Q4)
2. **What happens to a message in Urdu script?** `identify` returns `en` with confidence 0.1, because Urdu script is out of scope. The confidence is not yet wired into the gate, so today the message still goes to the English model. We state that as a known gap. (master 3.2)
3. **Why does the normaliser not translate or correct spelling?** Normalising must not change meaning. It unifies a few very common spellings so keyword lists work, and a human-reviewed lexicon should extend it later.

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Roman Urdu ki koi standard spelling nahi hoti, jaise "nahi", "nhi" aur "nai" sab ek hi lafz hain. Normaliser in spellings ko ek shakal deta hai, aur "yaaaar" jaise lambe huay harf chhote kar deta hai. Is se hamari keyword fehristein behtar kaam karti hain. Language identifier dekhta hai ke jumle mein kitne aam Roman Urdu lafz hain, aur usi hisab se faisla karta hai. Yeh andaza lagane ka asaan tareeqa hai, koi trained model nahi, is liye mixed jumlon mein ghalti ho sakti hai. Abhi language ki confidence aage faisle mein istemal nahi hoti, yeh agla kaam hai.

---

# Module 4. Emotion model

## 1. What it is

A quantised ONNX copy of a public RoBERTa model that reads a message and returns a probability for each of five core labels: `joy`, `sadness`, `fear_anxiety`, `anger`, `neutral`. It also gives up to three fine labels for display. It runs on the CPU only.

## 2. Why it exists

The decision table needs a feeling and a confidence to choose a strategy. Five labels are few enough to be reliable and map cleanly from both English and Roman Urdu datasets. The product rule is that every classifier output carries a calibrated confidence.

## 3. How it works

English path, in `app/emotion/classifier.py`, class `EnglishGoEmotionsAdapter`:

1. **Model.** `SamLowe/roberta-base-go_emotions-onnx`, revision `90ee0c1c4796d370e68968687b8ba51fc11224f4`, MIT licence, int8 file `model_quantized.onnx` (`ml/models/en_manifest.json`). It was fine-tuned by its author on GoEmotions: 28 labels (27 emotions plus neutral), and **multi-label**, so each label has its own sigmoid and they do not sum to 1.
2. **Files.** The binaries are gitignored. `ml/models/fetch_models.py` downloads them into `ml/export/en/`. Tracked JSON files hold the calibration (`ml/models/en_calibration.json`) and the manifest. If any file or package is missing, `load` raises `ModelNotAvailable`. The class never fabricates a prediction.
3. **Inference.** `tokenizers` encodes the **raw** text, truncated at 128 tokens, and onnxruntime (CPU provider) returns 28 logits. The raw text is used on purpose: the model was evaluated on raw text, so lowercasing would be train/serve skew (bank Q43).
4. **28 to 5.** `predict_from_fine_logits` calls the pure functions in `app/emotion/calibration.py`:
   1. `fine_scores`: sigmoid on each of the 28 logits.
   2. `core_log_odds`: for each core label, take the **maximum** fine score among the fine labels mapped to it, clip it to [1e-6, 1 - 1e-6], and convert to log-odds `log(s / (1 - s))`.
   3. `calibrate`: divide by the temperature T and apply softmax. (Module 5.)
5. **The mapping** (from `en_calibration.json`): `anger` gets anger, annoyance, disapproval; `fear_anxiety` gets fear, nervousness; `joy` gets joy, amusement, approval, excitement, gratitude, love, optimism, relief, pride, admiration, desire, caring; `sadness` gets sadness, disappointment, embarrassment, grief, remorse; `neutral` gets neutral. Five labels map to nothing and so contribute to no core score: disgust, surprise, realization, confusion, curiosity.
6. **Result.** `EmotionPrediction` holds `label` (argmax), `confidence` (its probability), the 5 `scores`, a `model_version` string such as `repo@90ee0c1+T1.706`, and display-only `fine_scores` and `fine_labels` (up to 3 with sigmoid at least 0.3). Fine labels never feed the decision table.
7. **Sharing.** `get_classifier()` returns one process-wide classifier, because building an ONNX session is much slower than running it.

**Roman Urdu is not wired.** `_REGISTRY` contains only `"en"`. For `roman_ur` the classifier raises `ModelNotAvailable`, `respond` sets confidence 0.0, and the strategy is `clarify`. The planned model is `Inferencelab/roman-urdu-emotion-xlmr-v2` (pinned revision `6edee71a6596b8e65de1eecca936c2b6da9675b1` in the notebook). It ships PyTorch weights and a custom head, so it cannot run here directly. The notebook `ml/notebooks/roman_urdu_onnx_export.ipynb` is meant to run **in Colab only**. It loads the model at the pinned revision, wraps it so it returns only the 7 raw logits, exports ONNX at opset 17 at max length 128, quantises it to int8, and compares the ONNX output against the original on a sample of 200 messages (parity check, seed 42). Whether this notebook has been run, and whether its pinned installs work on the current Colab image, is UNVERIFIED (the notebook says so itself). After the export, "task 5" wires the model in and evaluates it. Its card says it was trained on the corpus that our Roman Urdu test set comes from, so a fair estimate needs a new hand-written test set (bank Q38).

## 4. The maths, with one worked example

This example takes a **made-up** set of fine logits (everything else set to -6) and follows it through the real functions. Re-computed in `D:\mm-dev\tmp\defense_guide_part1_check.py`: an independent hand calculation and the app's `fine_scores`, `core_log_odds` and `calibrate` gave the same numbers.

Made-up logits and their sigmoids (`sigmoid(z) = 1 / (1 + e^-z)`):

| Fine label | Logit z | Sigmoid | Core group |
|---|---|---|---|
| admiration | 0.0 | 0.5000 | joy |
| gratitude | -1.0 | 0.2689 | joy |
| sadness | -0.5 | 0.3775 | sadness |
| disappointment | 0.5 | 0.6225 | sadness |
| nervousness | -1.5 | 0.1824 | fear_anxiety |
| fear | -2.5 | 0.0759 | fear_anxiety |
| annoyance | -2.0 | 0.1192 | anger |
| neutral | 1.0 | 0.7311 | neutral |
| surprise | 2.0 | 0.8808 | none (ignored) |

Core score is the maximum within the group: joy 0.5000, sadness 0.6225, fear_anxiety 0.1824, anger 0.1192, neutral 0.7311. Surprise has the highest sigmoid but belongs to no group, so it is ignored.

Log-odds of the winning fine label equal its logit: `[0.0, 0.5, -1.5, -2.0, 1.0]` for (joy, sadness, fear_anxiety, anger, neutral).

Softmax at T = 1 gives `[0.1747, 0.2880, 0.0390, 0.0236, 0.4748]`. The label is `neutral` with confidence **0.4748**.

With the fitted T = 1.7060 (Module 5) the log-odds become `[0.0, 0.293, -0.879, -1.172, 0.586]` and the softmax gives `[0.2057, 0.2757, 0.0854, 0.0637, 0.3696]`. The label is still `neutral`, but confidence is **0.3696**.

Because 0.3696 is below the clarify threshold 0.55, the rule `low_confidence_clarifies` would give `clarify` for this input.

Why this example matters: the message is mixed (a little sadness, a little neutral), the model is torn, and calibration makes the number say so honestly.

## 5. Design decisions and rejected alternatives

- **A published int8 ONNX model, no local training.** Rule: dev machine is CPU-only and training happens in Colab or Kaggle. Rejected: fine-tuning our own model (needs a GPU, ruled out); a 7-label Ekman model (would need its own ONNX export). Decision records: `0001` (provider, later superseded in part by `0003`) is about the LLM. `0002-emotion-inference-deps.md` pins `onnxruntime 1.32.0` and `tokenizers 0.23.3` as an optional `ml` extra and says `torch`, `transformers` and CUDA builds are **not** installed.
- **Max over the group, not sum or mean.** Summing favours groups with many labels (joy has 12, fear has 2); the mean dilutes one strong signal (bank Q24).
- **Five core labels for decisions, fine labels for display only.** Fine labels on short chat text are not reliable enough to act on.
- **Drop disgust and surprise** instead of forcing them into a core label, to avoid label noise (bank Q25).
- **One scalar temperature**, because the downstream gate needs one distribution over 5 labels and the model gives independent sigmoids (Module 5).
- **Raw text into the model, normalised text into the keyword stages** (bank Q43).

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_emotion_inference.py` | Fear and nervousness give `fear_anxiety`; strong neutral gives `neutral`; a disgust logit changes no core score; the core score is the max over the group; scores form a distribution over the 5 labels; temperature above 1 lowers the top probability; T = 1 equals a plain softmax; a non-positive T is rejected; the code matches a numpy reference of the eval script; `ModelNotAvailable` for Roman Urdu, an unknown language and a missing export directory; one shared classifier instance |
| `tests/test_emotion_inference.py` (tests marked `real`) | With the real int8 file: a joyful sentence gives `joy`; a very long text is truncated, not rejected; two predictions reuse one ONNX session. These need the downloaded model, and whether they ran at the last checkpoint is UNVERIFIED here |
| `tests/test_emotion_classifier.py` | Softmax sums to 1; `predict_from_logits` picks the argmax; a missing model raises instead of inventing a result |
| `tests/test_emotion_dataset.py` | The dataset loader: sample validation, a missing file raises, a CSV round trip, a bad row is rejected. Evaluation details are covered in part 3 |

The accuracy numbers come from the evaluation script `ml/eval/emotion_eval.py`, not from unit tests.

## 7. Limitations

Numbers below are from `docs/eval_reports/emotion_en.md` (frozen test set, n = 4404, English only).

| Metric | Value | 95% CI |
|---|---|---|
| Accuracy | 0.7575 | 0.7446 to 0.7699 (Wilson) |
| Macro-F1 | 0.7104 | 0.6889 to 0.7308 (bootstrap, 1000 resamples, seed 42) |

| Class | F1 | Support |
|---|---|---|
| joy | 0.8463 | 1863 |
| sadness | 0.6872 | 283 |
| fear_anxiety | 0.7215 | 80 |
| anger | 0.5630 | 572 |
| neutral | 0.7340 | 1606 |

- Latency: p50 18.6 ms, p95 44.2 ms for 200 single messages on one laptop (8 logical CPUs, onnxruntime 1.32.0). It does not generalise to other hardware.
- The test set keeps only comments whose labels all map to one core label, so it is easier than real chat and the numbers are optimistic.
- The data is Reddit text, not well-being chat.
- `fear_anxiety` has only 80 test rows, and per-class results have no confidence intervals, so that class is uncertain.
- Anger is the weakest class (F1 0.5630). The confusion matrix shows 213 of 572 anger messages predicted as neutral.
- Whether the model saw the official GoEmotions test split during its own fine-tuning is UNVERIFIED.
- English only. There is no Roman Urdu result, and no pooled number may be quoted.

## 8. Three likely viva questions

1. **Did you train your own model?** No. We used a published int8 ONNX model and calibrated it on our validation split; training would need a GPU and happens off the dev machine by project rule. (bank Q36 and Q37)
2. **Why is there no Roman Urdu result?** The model must first be converted to ONNX in Colab, and its card says it was trained on the corpus our test set comes from, so a fair estimate needs a new hand-written test set. Until then Roman Urdu always gets `clarify`. (bank Q38 and Q80)
3. **Isn't 75.8% inflated?** Probably, compared with real chat, because ambiguous comments were excluded. The set is still fair for comparing methods because it is frozen. We state it as a limitation. (bank Q40)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Emotion model ek tayyar shuda English model hai jo message padh kar paanch jazbaat mein se ek ka andaza lagata hai: khushi, udaasi, dar ya fikar, ghussa, aur neutral. Hum ne yeh model khud train nahi kiya, sirf apne laptop par chalaya, woh bhi bina GPU ke. Model pehle 28 chhote jazbaat ke number deta hai, phir har group ka sab se bara number le kar paanch bante hain. Is ke test ke natayej English par achhe hain, lekin yeh asal chat se kuch behtar hain kyun ke test set aasaan tha. Roman Urdu ka model abhi laptop par nahi chalta, pehle usay Colab mein ONNX mein badalna hai. Is liye Roman Urdu message par MindMate jawab ka andaza nahi lagata, balkay pooch leta hai.

---

# Module 5. Calibration and the uncertainty gate

## 1. What it is

Calibration turns the model's raw scores into probabilities that match how often the model is right. The uncertainty gate is one rule in the decision table that sends low-confidence messages to the `clarify` strategy, which asks the user instead of guessing.

## 2. Why it exists

Product rules: every classifier output carries a calibrated confidence, and low confidence routes to "clarify", never to a guess presented as fact. An over-confident wrong guess ("you sound anxious") would break the "never state what the user did not say" rule.

## 3. How it works

1. **Temperature scaling** (`calibrate` in `app/emotion/calibration.py`): divide the 5 core log-odds by one number T, then softmax. `T > 1` softens over-confident output. A non-positive T raises `ValueError`.
2. **Fitting T** (done offline by `ml/eval/emotion_eval.py`, not at runtime): minimise the mean negative log-likelihood on the **validation** split only (n = 4426). A grid from 0.25 to 5.0 in steps of 0.05 gave 1.7, then a golden-section search inside [1.65, 1.75] refined it. The result is **T = 1.7060**, stored in `ml/models/en_calibration.json` as 1.7059907818937363 and included in the model version string `...+T1.706`.
3. **Confidence** is the probability of the winning label after calibration (`EmotionPrediction.confidence`).
4. **The gate.** `config/thresholds.yaml` holds `version: "thresholds-0.1.0"` and `clarify: 0.55`. In `config/reasoning_rules.yaml` (version `reasoning-rules-0.2.0`) the rule `low_confidence_clarifies` has `confidence_below: threshold.clarify` and strategy `clarify`. It is the second rule, after `crisis_overrides_everything` and before the strategy rules. `ReasoningEngine._matches` in `app/reasoning/engine.py` tests `inp.confidence < threshold`, a **strict** less-than.
5. **What the user sees.** The strategy `clarify` makes the prompt ask a question. The strategies `reflect` and `support` only apply when the confidence is at least 0.55. With Phase C, a rule above them also sends an ambiguous concern to `clarify` (Module 6, part 2).
6. **Logged with every analysis:** `threshold_version`, `rule_table_version`, and the `model_version` that contains T, in the `provenance` dictionary.

## 4. The maths, with one worked example

Re-computed in `D:\mm-dev\tmp\defense_guide_part1_check.py`.

Take three scores (log-odds) `z = [2.0, 1.0, 0.0]` for three labels and T = 1.7060.

**Without calibration (T = 1).**
- `e^2.0 = 7.3891`, `e^1.0 = 2.7183`, `e^0 = 1.0000`. Sum = 11.1074.
- Probabilities: 7.3891 / 11.1074 = 0.6652, 2.7183 / 11.1074 = 0.2447, 1 / 11.1074 = 0.0900.
- Confidence = **0.6652**. Since 0.6652 is not below 0.55, the strategy would not be `clarify`.

**With calibration (T = 1.7060).**
- Divide: `2.0 / 1.7060 = 1.1723`, `1.0 / 1.7060 = 0.5862`, `0 / 1.7060 = 0`.
- `e^1.1723 = 3.2295`, `e^0.5862 = 1.7971`, `e^0 = 1`. Sum = 6.0266.
- Probabilities: 0.5359, 0.2982, 0.1659.
- Confidence = **0.5359**. This is below 0.55, so the rule `low_confidence_clarifies` fires and the strategy is `clarify`.

The ranking did not change (the label is the same), only the confidence did. That is why `test_temperature_above_one_lowers_max_probability` exists: T above 1 only lowers the top probability.

Check on the real data (from `emotion_en.md`, test n = 4404):

| | Before (T = 1) | After (T = 1.7060) |
|---|---|---|
| ECE (15 bins) | 0.1297 | 0.0234 |
| NLL | 0.7743 | 0.6528 |
| Brier | 0.3704 | 0.3433 |

ECE is the average gap between confidence and accuracy over bins, weighted by bin size. It fell from 0.1297 to 0.0234. On the validation split, where T was fitted, ECE went from 0.1206 to 0.0282, which is not a held-out number.

What the 0.55 threshold does on the English test set (from the report): 3743 of 4404 predictions have confidence at least 0.55, which is 0.8499 of the set, and their accuracy is 0.8146. So about 15% (661 messages) would be sent to `clarify`. At 0.85 the share drops to 0.4657 and the accuracy in that band rises to 0.9069.

## 5. Design decisions and rejected alternatives

- **Temperature scaling, one scalar.** Simple, keeps the ranking, cannot overfit much. Rejected: per-class calibration (needs more data per class, and `fear_anxiety` has 80 test rows); isotonic regression (needs more data and can overfit). Limitation: one T does not fix per-class miscalibration.
- **Fit on validation only, report on the frozen test.** The tech rules require thresholds tuned on validation only and the test set frozen before final training (bank Q32).
- **A decision table in YAML, not `if` statements.** The strategy is data that a supervisor can read and that is recorded with each decision (bank Q61).
- **Strict less-than at the threshold.** A confidence exactly 0.55 is not low. A test pins this.
- **The 0.55 value is a placeholder.** The file header says thresholds are tuned on the validation split, but `emotion_en.md` says "No clarify threshold is chosen here (task 6)". Say plainly that 0.55 was **not** tuned yet (bank Q34, which describes the selective-prediction method for choosing it properly, per language).
- **Decision records:** no `0001` to `0007` record covers calibration. The method is documented in `docs/eval_reports/emotion_en.md` and the master doc 3.1.3 and 3.6.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_emotion_inference.py` | T above 1 lowers the top probability; T = 1 equals a plain softmax; a non-positive T is rejected; the code matches a numpy reference of the eval script step for step |
| `tests/test_emotion_classifier.py` | Softmax sums to 1 |
| `tests/test_reasoning.py` | Low confidence gives `clarify`; confidence **exactly** 0.55 is not low; confident distress gives `reflect`; confident joy or neutral gives `support`; the decision carries `rule_table_version` (and it equals `reasoning-rules-0.2.0`); the crisis rule beats everything; the low-confidence rule precedes the ambiguity rule; unknown rule keys and strategies raise an error that names the rule |

## 7. Limitations

- The clarify threshold 0.55 is a placeholder, not tuned, and there is one value for both languages. The roadmap plans per-language thresholds.
- T was fitted on English only. Roman Urdu will need its own T from its own validation split.
- Temperature scaling fixes overall calibration, not per-class errors. Class-level calibration is not reported.
- Calibration was measured on a test set that is easier than real chat, so on real messages the confidence may be less reliable.
- ECE depends on the number of bins (15 here) and is noisy for small samples (bank Q33).
- The gate looks only at the emotion confidence. Language confidence is not an input (Module 3).
- A bad calibration would show up as wrong `clarify` rates: too many questions if T is too high, or confident guesses if too low.

## 8. Three likely viva questions

1. **What does calibrated confidence mean, and how did you get it?** When the model says 80%, it should be right about 80% of the time. We divided the log-odds by one temperature T = 1.7060, fitted on the validation split, which cut ECE from 0.1297 to 0.0234 on the test set. (bank Q30 and Q31)
2. **Why fit T on validation and not on test?** Anything tuned on the test set makes the test result optimistic. Validation is for choosing settings, and the frozen test is for reporting. (bank Q32)
3. **How was 0.55 chosen?** It is a placeholder. The plan is selective prediction on the validation split: choose the smallest threshold whose lower 95% Wilson bound on selective accuracy meets a target agreed with the supervisor, per language. (bank Q34)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Model kabhi kabhi zaroorat se zyada pur-aitemaad hota hai, yaani 90 percent kehta hai lekin asal mein itni baar sahi nahi hota. Calibration is ko theek karti hai: hum score ko ek number T se taqseem karte hain, jo humne validation data par dhoonda, aur woh 1.706 nikla. Is se model ka bharosa kam ho kar asal haqeeqat ke qareeb aa jata hai. Phir ek simple qaida dekhta hai ke bharosa 0.55 se kam hai ya nahi. Agar kam ho to MindMate andaza nahi lagata, balkay aap se sawal poochta hai. Yeh 0.55 abhi ek shuruati qeemat hai, isay validation data se theek karna baqi hai.

---

*End of part 1. Part 2 (modules 6 to 13) and part 3 (modules 14 to 20 and the appendix) are to be appended below.*
