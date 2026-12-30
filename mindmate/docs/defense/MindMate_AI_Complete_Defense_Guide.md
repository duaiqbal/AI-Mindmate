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

**Part 2 (written in this file, after the end-of-part-1 line)**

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

# PART 2. Reasoning, language model and output checks

Code state described in part 2: commit `c226d7d`. All worked examples below were re-computed with the real code in `D:\mm-dev\tmp\defense_guide_part2_check.py` and its `_b`, `_c` and `_d` companions (outside the repository).

---

# Module 6. Decision table

## 1. What it is

The decision table is a YAML file, `config/reasoning_rules.yaml`, that picks one of four response strategies (`crisis_response`, `clarify`, `reflect`, `support`). The engine in `app/reasoning/engine.py` reads the rules from top to bottom and returns the first rule that matches.

## 2. Why it exists

Product rule: the choice of strategy comes from an auditable decision table, "data, not scattered ifs". A supervisor can read the file and see exactly why a message got a question instead of a reflection. Every decision also records which rule fired and which versions were used.

## 3. How it works

1. `ReasoningInput` (a frozen dataclass in `engine.py`) carries `emotion`, `confidence`, `crisis`, and four Phase C fields with safe defaults: `pattern_available`, `concern_available`, `concern_ambiguous`, `trend`. Its `__post_init__` rejects an unknown emotion, an unknown trend, or a confidence outside 0 to 1.
2. `ReasoningEngine.__init__` takes the rules document and the thresholds document (`config/thresholds.yaml`, version `thresholds-0.1.0`, `clarify: 0.55`). It validates that every rule uses a known strategy.
3. `decide()` loops over the rules. For each rule, `_matches()` checks every key under `when`. All keys must hold. An unknown key raises `ValueError` naming the rule.
4. The shipped table is version `reasoning-rules-0.2.0`. The rules, in order:

| # | Rule name | Condition | Strategy |
|---|---|---|---|
| 1 | `crisis_overrides_everything` | `crisis: true` | `crisis_response` |
| 2 | `low_confidence_clarifies` | `confidence_below: threshold.clarify` | `clarify` |
| 2b | `ambiguous_concern_clarifies` | `concern_available: true` and `concern_ambiguous: true` | `clarify` |
| 3 | `confident_distress_reflects` | `emotion_in: [sadness, fear_anxiety, anger]` | `reflect` |
| 4 | `confident_positive_supports` | `emotion_in: [joy, neutral]` | `support` |

   If nothing matches, `default_strategy` is `clarify`.
5. The `Decision` returned holds the strategy, `matched_rule`, `rule_table_version`, `threshold_version` and the thresholds used. The orchestrator stores these in the analysis provenance.

**Precedence in words:** crisis first, then low confidence, then an ambiguous concern, then the emotion rules. Because the confidence rule comes before the emotion rules, a rule 3 or 4 match always means the confidence was at least 0.55.

## 4. The logic, with one worked example

Run through the real engine in the scratch script.

| Input | First matching rule | Strategy |
|---|---|---|
| sadness, confidence 0.62, a concern is available and ambiguous | `ambiguous_concern_clarifies` (rules 1 and 2 fail: not crisis, 0.62 is not below 0.55) | `clarify` |
| sadness, confidence 0.62, no concern | `confident_distress_reflects` | `reflect` |
| sadness, confidence 0.50 | `low_confidence_clarifies` (0.50 < 0.55) | `clarify` |
| sadness, confidence 0.55 exactly | rule 2 fails because the test is strict, so `confident_distress_reflects` | `reflect` |
| joy, confidence 0.90 | `confident_positive_supports` | `support` |
| sadness, confidence 0.50, crisis true | `crisis_overrides_everything` | `crisis_response` |

Notice row 6: the crisis rule wins even when confidence is low, because it is listed first.

## 5. Design decisions and rejected alternatives

- **YAML table, not code.** Rejected: nested `if` statements (hard to audit) and a learned policy (needs data we do not have and cannot be explained). Bank Q61. Decision record: none of 0001 to 0007 is specific to this choice, but 0006 covers the extension of the table in Phase C.
- **Extension without breaking old behaviour.** The Phase C inputs default to values that reproduce `reasoning-rules-0.1.0`. A test pins this.
- **Unknown condition names raise an error.** A typo in the YAML must not silently disable a rule.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_reasoning.py` | Crisis beats everything; low confidence gives `clarify`; confidence exactly at the threshold is not low; confident distress reflects; confident joy or neutral supports; the decision carries versions; the table version is `reasoning-rules-0.2.0`; new fields default to Phase B behaviour; an ambiguous concern clarifies when confident; an ambiguous flag without an available concern is ignored; crisis beats an ambiguous concern; the low-confidence rule comes before the ambiguity rule; invalid emotion and out-of-range confidence are rejected |

## 7. Limitations

- Two inputs are read by the engine but **no shipped rule uses them**: `pattern_available` and `trend` (the condition `trend_in` exists, but `reasoning_rules.yaml` has no rule with it). Say this plainly if asked: the mood trend and the pattern flag are computed and logged, but today they do not change the strategy. The pattern insight is attached later, only for `reflect` and `support`.
- The strategy set is small (four). It cannot express "give practical suggestions". That is the job of the dialogue act (Module 13).
- The 0.55 threshold is a placeholder (Module 5).
- The rule table is only as good as the emotion label and confidence that feed it. Roman Urdu has no emotion model yet.

## 8. Three likely viva questions

1. **Why a YAML table and not a model?** The table is readable, versioned and logged per decision, and a model would need labelled strategy data that does not exist. (bank Q61)
2. **What happens if two rules could match?** Order decides. The first match wins, and crisis is first.
3. **Does the mood trend change the strategy?** Not yet. The trend is computed and stored in the trace, and the engine accepts it, but no rule uses it. We would add a rule with `trend_in` after the supervisor approves the wording.

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Decision table ek simple file hai jisme qaide upar se neeche likhe hote hain. Computer pehla qaida dhoondta hai jo is message par lagta hai, aur wahin ruk jata hai. Sab se pehla qaida crisis ka hai, is liye agar khatre ki baat ho to baaki sab qaide ignore ho jate hain. Dusra qaida kehta hai ke agar model ko apne andaze par bharosa kam hai to andaza nahi lagana, sawal poochna hai. Is tarah har faisla likha hua aur check karne ke qabil hota hai. Abhi mood trend is table mein istemaal nahi hota, yeh baat hamein saaf bata deni chahiye.

---

# Module 7. Evidence store and pattern insights

## 1. What it is

The evidence store keeps, for each past message, only derived data: the day, the language, the topics found, and the emotion probabilities. A pattern insight is a hedged question such as "exams and sadness came up together, could they be connected?", offered only when the history passes a statistical policy.

## 2. Why it exists

The product shows the user the evidence behind any insight and never asserts a cause. So an insight must come from counted evidence, not from the LLM's guess. The policy also stops weak patterns from being shown: a feeling that recurs by chance in a few messages must not become "a pattern".

## 3. How it works

Files: `app/reasoning/evidence.py` (evidence items, topic cues), `app/reasoning/insights.py` (detector), `app/reasoning/policy.py` (policy loader), `app/longitudinal/stats.py` (Beta and Monte Carlo), `app/longitudinal/patterns.py` (the hedged question text and the list of difficult emotions), `config/pattern_policy.yaml`, `config/pattern_topics.yaml`.

1. **Evidence item.** `build_evidence` finds topics by whole-word match of the cues in `config/pattern_topics.yaml` (version `pattern-topics-0.1.0`, six topics: work, study, family, friends, sleep, money, still PENDING HUMAN REVIEW). The message text is used only for matching and is **not stored**.
2. **A difficult message.** A message "shows" an emotion when its top emotion is `sadness`, `fear_anxiety` or `anger` with confidence at least the clarify threshold (0.55). `joy` and `neutral` never form insights.
3. **Counting (policy 0.2.0, `unit: message`).** For a topic t and a difficult emotion e: `n` = messages containing t, `k` = of those, messages showing e. `n_i` = all other messages, `k_i` = of those, messages showing e.
4. **Spread gates** (`min_topic_days: 3`, `min_span_days: 14`, `min_non_topic_days: 3`). The topic must appear on at least 3 separate days, spread over at least 14 days, and there must be at least 3 days with other messages as a baseline.
5. **Beta posteriors.** The rate of e among topic messages is modelled as Beta(a + k, a + n - k), and the rate among other messages as Beta(a + k_i, a + n_i - k_i). The primary prior is a = 1 (uniform). The robustness prior is a = 0.5 (Jeffreys).
6. **Monte Carlo Pi.** `prob_greater` draws 20000 pairs (`mc_samples`) with `random.Random(20260101)` (`seed`) and counts how often the topic draw is larger. Pi is that fraction, an estimate of P(theta_topic > theta_other). The fixed seed makes the result reproducible.
7. **Corrected threshold.** m is the number of (topic, emotion) pairs of this user that pass the spread gates. The bar is `1 - (1 - pi_0) / m` with `pi_0 = 0.90` (`multiplicity: bonferroni`). Both the uniform Pi and the Jeffreys Pi (`require_prior_robust: true`) must reach it.
8. **Selection.** Rejected keys (the user said "that's wrong") are skipped. The rest are sorted by Pi, and at most **two** insights are kept (`MAX_INSIGHTS = 2`). Up to five evidence ids are attached.
9. **Where rejected keys come from.** `api/stored_history.py` loads corrections with status `rejected` from the database and `api/chat.py` merges them with the request's `dismissed_insights`. The m is counted before rejections, so rejecting one insight never lowers the bar for another.
10. **Fails safe.** A missing or invalid policy file gives no insights.

## 4. The maths, with one worked example

**The corrected threshold for m = 18 and pi_0 = 0.90.** 18 is the largest m possible here (6 topics times 3 difficult emotions).

- `(1 - 0.90) / 18 = 0.10 / 18 = 0.005556`
- `1 - 0.005556 = 0.99444`

So with every pair passing the gates, Pi must be at least 0.9944. With m = 1 it is 0.90, and with m = 4 it is 0.975.

**A borderline history.** The user mentions study in 6 messages and 4 of them show sadness. Among their other 40 messages, 8 show sadness.

- Topic rate posterior (a = 1): Beta(1 + 4, 1 + 6 - 4) = Beta(5, 3), mean 5/8 = 0.625.
- Other rate posterior: Beta(1 + 8, 1 + 40 - 8) = Beta(9, 33), mean 9/42 = 0.2143.
- Monte Carlo (seed 20260101, 20000 draws): **Pi = 0.98785**. With the Jeffreys prior: Pi = 0.9890.
- Without correction (threshold 0.90): 0.98785 is above 0.90, so the insight would be shown.
- With m = 18 (threshold 0.9944): 0.98785 is below it, so **no insight**.
- With m = 4 (threshold 0.975): shown.

The same data passes or fails depending on how many comparisons the user's history makes possible. That is the point of the correction. If the spread gates are not passed, nothing is computed for that pair at all.

Note: Monte Carlo is an estimate. The test `test_stats_hand.py` checks it against an exact value computed by hand.

## 5. Design decisions and rejected alternatives

- **Beta-Binomial, not "it came up twice".** It uses the sample size: 3 of 4 and 30 of 40 have the same rate but not the same certainty. (bank Q73)
- **Message-level counting plus the correction, chosen in decision 0006** after the evaluation below. Rejected: day-level counting (kept as `unit: day`, the 0.1.0 detector).
- **Bonferroni-style correction.** It treats Pi like one minus a one-sided p-value. That is an approximation, so **no family-wise error rate is guaranteed**. The policy file says this itself. (bank Q75)
- **Two priors.** The insight must survive both, so it does not depend on one prior choice.
- **Insights are questions with evidence ids.** Decision 0006 and the product rules.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_insights.py` | A history meeting every threshold surfaces; none policy gives nothing; two topic days never surface; each spread gate blocks; Pi below pi_0 blocks; the Jeffreys gate blocks; a rejected key never returns; low-confidence days do not count; joy and neutral never form insights; the question is hedged and states no cause (English and Roman Urdu); at most two insights, deterministic |
| `tests/test_insights_unit_multiplicity.py` | `day + none` reproduces the 0.1.0 detector; the shipped policy is 0.1.0 plus unit and multiplicity; message counting on days with several messages; the corrected threshold for m = 6; the Jeffreys gate uses the corrected threshold; unknown settings raise |
| `tests/test_evidence.py` | Cues load; matching is whole word, sorted and deterministic; no text is stored; a low-confidence day is not an emotion day; invalid files give no topics |
| `tests/test_pattern_policy.py` | The shipped file loads and is marked as placeholder; bad values are rejected |
| `tests/test_stats_hand.py`, `tests/test_stats_smoke.py` | Beta posterior and means, and Monte Carlo against an exact value |
| `tests/test_synthetic_generator.py`, `tests/test_synthetic_eval.py` | The synthetic history generator and the evaluation harness |

## 6b. The evaluation story, and why it is not an independent test

Source: `docs/eval_reports/synthetic_patterns.md` and decision 0006. Synthetic users only, from `ml/eval/synthetic_history.py`.

1. **Task 10.4** ran policy 0.1.0 (day counting, no correction) with 100 injected users and 100 control users per language, seed 20260101. Recall was 100/100 in both languages. But **96/100 `en` and 95/100 `roman_ur` control users received a false insight.** The detector was far too eager.
2. **Task 10.5** compared four combinations with 50 injected and 50 control users per language:

| Combination | False insights on controls `en` / `roman_ur` |
|---|---|
| day + none | 48/50 and 50/50 |
| day + bonferroni | 10/50 and 9/50 |
| message + none | 41/50 and 43/50 |
| **message + bonferroni (shipped)** | **4/50 and 4/50** |

   Recall stayed 50/50 in both languages for all four. The 95% Wilson interval for 4/50 is 3.2 to 18.8%. For injected users, false insights for the shipped setting were 5/50 (`en`) and 8/50 (`roman_ur`).
3. **Why it is not independent.** The fix was chosen **after** seeing the failure on the same generator, then measured on that generator again. The generator also draws each message's emotion independently, so it cannot show the overconfidence that same-day moods would cause. It uses the same settings for both languages, so the `en` and `roman_ur` results are two samples of one process and do not compare the languages. The numbers say nothing about real users. Never pool the two languages into one headline number.

## 7. Limitations

- All policy numbers are placeholders awaiting the owner and the supervisor. `config/pattern_policy.yaml` says so.
- Topic cues are a draft word list, not reviewed by a native speaker, and Roman Urdu spellings vary.
- Messages on the same day are treated as independent, which can make Pi overconfident on real data.
- The correction is an approximation without a guaranteed error rate.
- No real-user evaluation exists. The English emotion model's errors also flow into the counts.

## 8. Three likely viva questions

1. **How do you avoid inventing a pattern?** Counted evidence only: spread gates, a Beta posterior for each side, a Pi threshold raised by the number of possible comparisons, and the insight is a question with evidence ids that the user can reject. (bank Q27, Q73)
2. **What did your evaluation show?** On synthetic data the first detector gave false insights to 96/100 and 95/100 controls. The shipped setting gives 4/50 and 4/50 with recall 50/50. It was tuned on the same generator, so it is not an independent test. (bank Q76)
3. **Is the correction a real Bonferroni?** No. It is Bonferroni-style, because Pi is a posterior probability and not a p-value, so it gives no guaranteed error rate. (bank Q75)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

MindMate sirf tab kehta hai ke "yeh cheezein ek saath aati hain" jab uske paas ginti ka saboot ho. Hum dekhte hain ke kisi topic ke messages mein udaasi kitni baar aayi, aur baaki messages mein kitni baar. Phir ek hisaab se andaza lagate hain ke topic wale messages mein udaasi zyada hai ya nahi. Jitne zyada combinations ho sakte hain, utni hi sakht shart rakhi jati hai, taake ittefaqi baat pattern na ban jaye. Jawab hamesha sawal ki shakal mein hota hai, saboot ke saath, aur user keh sakta hai "yeh ghalat hai". Yeh sab abhi sirf nakli (synthetic) data par parkha gaya hai, asli logon par nahi.

---

# Module 8. Mood trend

## 1. What it is

The mood trend looks at the user's daily mood ratings and says "rising", "falling" or "not enough evidence". It uses the Mann-Kendall test, a standard test for a monotonic trend, and reports Sen's slope as the size of the change.

## 2. Why it exists

A few good or bad days are normal. The product must not announce a trend from ordinary ups and downs, so the label appears only when there are enough days and the result is statistically clear.

## 3. How it works

Files: `app/longitudinal/trend.py` (`compute_trend`, `classify_trend`) and `app/longitudinal/stats.py` (`mann_kendall`, `sen_slope`).

1. `compute_trend` groups the mood logs by calendar day and averages them (rounded to 2 decimals). Several logs on one day count once.
2. `classify_trend` keeps the last `mk_window_days` = 30 calendar days ending at the latest day. A **higher mood value is better** (decision 0006, item 5).
3. If there are fewer than `mk_min_n` = 7 days, the label is `not_enough_evidence`.
4. `mann_kendall` computes:
   - **S** = the sum over all pairs i < j of the sign of (x_j - x_i). Positive S means later values tend to be higher.
   - **Var(S)** with the tie correction: `(n(n-1)(2n+5) - sum over tied groups of t(t-1)(2t+5)) / 18`.
   - **Z** with continuity correction: `(S - 1) / sqrt(Var)` if S > 0, `(S + 1) / sqrt(Var)` if S < 0, and 0 if S = 0.
   - **p** (two-sided) = `2 * (1 - Phi(|Z|))`, using `math.erf`.
   - **Sen's slope** = the median of all pairwise slopes (x_j - x_i) / (j - i).
5. The label is `rising` if `p < mk_alpha` (0.05) and S > 0, `falling` if `p < 0.05` and S < 0, otherwise `not_enough_evidence`.
6. A missing policy file gives `not_enough_evidence`. The result (label, n, S, Z, p, Sen slope) goes into the reasoning trace.

## 4. The maths, with one worked example

The series is `[4, 3, 3, 2, 2, 3, 2]` (seven days). Hand calculation, checked by the real code.

**S.** Compare each value with every later value (sign of later minus earlier).

| Earlier value | Later values | Signs | Sum |
|---|---|---|---|
| 4 (day 1) | 3, 3, 2, 2, 3, 2 | all negative | -6 |
| 3 (day 2) | 3, 2, 2, 3, 2 | 0, -1, -1, 0, -1 | -3 |
| 3 (day 3) | 2, 2, 3, 2 | -1, -1, 0, -1 | -3 |
| 2 (day 4) | 2, 3, 2 | 0, +1, 0 | +1 |
| 2 (day 5) | 3, 2 | +1, 0 | +1 |
| 3 (day 6) | 2 | -1 | -1 |

S = -6 - 3 - 3 + 1 + 1 - 1 = **-11**.

**Variance.** `n(n-1)(2n+5) = 7 * 6 * 19 = 798`. The value 3 appears 3 times and the value 2 appears 3 times. Each tied group of 3 gives `3 * 2 * 11 = 66`, so the tie term is 132. `Var = (798 - 132) / 18 = 666 / 18 = 37`.

**Z.** S is negative, so `Z = (-11 + 1) / sqrt(37) = -10 / 6.0828 = -1.644`.

**p.** `2 * (1 - Phi(1.644)) = 0.1002`, about 0.10.

**Sen's slope** = -0.25 per day (median of the 21 pairwise slopes).

Since 0.10 is not below 0.05, the label is **not enough evidence**, even though the numbers drift down. The test `test_trend_classify.py::plan_example_is_not_enough_evidence` pins this example.

## 5. Design decisions and rejected alternatives

- **Mann-Kendall, not linear regression.** Moods are few, ordinal and not normally distributed. Mann-Kendall uses only the order of values and handles ties. (bank Q28)
- **Daily averages, not raw logs,** so a user who logs five times in one day does not dominate.
- **The display EWMA is not used for the label.** The docstring says so. The smoothed line is for the chart only.
- **Two-sided p with continuity correction** is the conservative choice for small n.
- **Decision record:** 0006, item 5 (direction of the scale).

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_stats_hand.py` | Mann-Kendall on a hand-computed series; all ties; a constant series; a short series |
| `tests/test_trend_classify.py` | The shipped policy loads; the plan example is not enough evidence; rising and falling are labelled; six values are not enough; a constant series is not enough; no policy; plain numbers are accepted; the 30-day window restricts days |
| `tests/test_mood_trend_api.py`, `tests/test_mood_entries_api.py` | The API for mood entries and trend |

## 7. Limitations

- The 7-day minimum, the 0.05 level and the 30-day window are placeholders awaiting approval.
- Mann-Kendall assumes independent observations. Mood logs on consecutive days are often correlated, so p can be too small.
- Ratings are self-reported and the user may log only on bad days, which biases the series.
- The label is not used by the decision table yet (Module 6).
- Evaluated only on hand and synthetic series, never on real users.

## 8. Three likely viva questions

1. **Why Mann-Kendall?** It needs no normal distribution, works with few points and ties, and Sen's slope gives a robust size. (bank Q28)
2. **Your example has a falling pattern. Why does the app say not enough evidence?** S = -11 with variance 37 gives Z = -1.64 and p about 0.10, which is above 0.05. With seven days the test cannot rule out chance. (bank Q74)
3. **Which direction is "better"?** A higher mood value is better, so a positive S is "rising" and a negative S is "falling".

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Mood trend yeh dekhta hai ke pichle kuch dinon mein aapka mood upar ja raha hai ya neeche. Hum har din ka ausat lete hain, aur kam az kam saat din chahiye hote hain. Phir har din ko baad ke dino se milate hain aur ginte hain ke kitni baar mood barha aur kitni baar ghata. Agar farq itna wazeh ho ke ittefaq mushkil lage, tab hi "barh raha hai" ya "ghat raha hai" kaha jata hai. Warna app kehta hai ke abhi saboot kafi nahi. Ek do bure din ko trend nahi samjha jata.

---

# Module 9. Concern ranking

## 1. What it is

Concern ranking finds which everyday concern (for example "academic pressure") shows up most often on the user's difficult days. It gives each concern a probability and a credible interval, and it says when two concerns are too close to separate.

## 2. Why it exists

The product must not state a cause the user did not state. A concern may be named only from the user's own evidence, only as a question, and never as a single answer when the data is unclear. The ranking supplies the "allowed claims" list that the reply is checked against (Modules 10 and 12).

## 3. How it works

Files: `app/reasoning/concerns.py`, `config/concerns.yaml` (version `concerns-0.1.0`), `config/alternatives.yaml`, `app/longitudinal/stats.py`.

1. **Ontology.** Five non-clinical concerns, each grouping topics from `pattern_topics.yaml`: `academic_pressure` (study), `sleep_overload` (sleep, work), `family_tension` (family), `money_worry` (money), `connection` (friends, family). The file is PENDING HUMAN REVIEW (`reviewed_by` is empty) and the Roman Urdu labels are an unreviewed draft. The loader checks that every topic exists and that every concern has labels in both languages.
2. **Alternatives.** `alternatives.yaml` must give 2 to 3 alternative explanations per concern per language (`MIN_ALTERNATIVES`, `MAX_ALTERNATIVES`), checked at load time.
3. **Counts N_c** (`concern_counts`): the number of days on which a topic of concern c appeared **and** the user had a difficult day (some item that day with top emotion sadness, fear_anxiety or anger at confidence at least 0.55).
4. **Posterior** (`rank_concerns`): Dirichlet(1 + N), that is, one pseudo-count per concern plus the real counts. Each concern's mean is `alpha_c / sum(alpha)`.
5. **Credible interval** for the top two concerns: the 95% equal-tailed interval of the Beta(alpha_c, rest) marginal, from 20000 seeded draws.
6. **Ambiguous** if the two intervals overlap, or if the total number of concern-days is below `min_concern_days` = 3.
7. **What is shown** (`present_concerns`): one concern if clear, the top two if ambiguous (both need at least one day), and none if ambiguous with fewer than two. A single concern is never returned as the answer when ambiguous.
8. **Only when the message touches it.** In `chat/orchestrator.py`, `concern_available` is true only if the **current** message has a topic belonging to a concern that has at least one concern-day. `concern_ambiguous` is true only if the result is ambiguous **and** fewer than two concerns have evidence. So an unrelated message is never turned into a `clarify` turn by an old ambiguity, and when two or more candidates exist the frame offers both instead of asking.

## 4. The maths, with one worked example

Concerns in sorted id order: academic_pressure, connection, family_tension, money_worry, sleep_overload.

**Case A, ambiguous.** Counts N = [5, 1, 1, 0, 2], total 9.
- alpha = 1 + N = [6, 2, 2, 1, 3], sum 14.
- Means: academic 6/14 = 0.4286, sleep 3/14 = 0.2143, connection and family 2/14 = 0.1429, money 1/14 = 0.0714.
- 95% intervals (seed 20260101, 20000 draws): academic (0.190, 0.684), sleep (0.051, 0.456).
- They overlap (0.190 is below 0.456), so **ambiguous**. The frame offers both academic pressure and sleep and overload, as questions.

**Case B, clear.** Counts N = [20, 0, 0, 0, 0], total 20.
- alpha = [21, 1, 1, 1, 1], sum 25. Academic mean 21/25 = 0.84.
- Intervals: academic (0.674, 0.952), the runner-up (0.001, 0.142). No overlap, and the total is above 3, so **not ambiguous**. One concern is allowed.

**Case C, too little data.** N = [1, 1, 0, 0, 0]: total 2 is below 3, so ambiguous no matter what the intervals are.

## 5. Design decisions and rejected alternatives

- **Dirichlet(1 + N), with a uniform prior.** It handles small counts honestly: with 1 or 2 days the intervals are wide and overlap, so the app asks instead of claiming.
- **Closed, non-clinical list.** Rejected: free-text concerns from the LLM, which would let the model invent causes. Decision 0006.
- **Counting days, not messages,** because one bad day should not count many times.
- **The user's difficult day, not the same message.** The count joins a topic day and a difficult day, which is looser than "the topic message was sad". This is a known simplification.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_concerns_rank.py` | Counts use confident difficult days; a clear winner is not ambiguous; a near tie is ambiguous; a total below the minimum is ambiguous; a low total with a clear gap is still ambiguous; ambiguous with one concern gives no single answer; means sum to one and intervals exist for the top two; the ranking is reproducible |
| `tests/test_concern_loaders.py` | Ontology and alternatives load and validate; bad files raise a clear error |
| `tests/test_reasoning.py` | An ambiguous concern gives `clarify` and an unavailable one is ignored |
| `tests/test_orchestrator_phase_c.py` | The Phase C turn end to end |

## 7. Limitations

- Concern content and alternatives are human-authored and unreviewed. The Roman Urdu labels are a draft.
- A concern is only a grouping of topic words. If the user does not use the words, the concern is never seen.
- The "difficult day" join can link a topic to a feeling that came from something else on the same day.
- Five concerns cannot cover a real life. The list is closed on purpose.
- Evaluated on synthetic users only.

## 8. Three likely viva questions

1. **How do you avoid telling the user why they feel sad?** Concerns come from a closed list, appear only as questions with alternatives, and the grounding check rejects a reply that names a concern outside the allowed list. (bank Q78)
2. **What does "ambiguous" mean?** The credible intervals of the top two concerns overlap, or there are fewer than three concern-days in total.
3. **Why not let the LLM decide the concern?** It would invent causes, and we could not audit or reproduce them. (bank Q48)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Hum ek chhoti si fehrist rakhte hain, jaise parhai ka dabao ya neend aur kaam ka bojh. Mushkil dino mein jo topic baar baar aata hai, hum uski ginti karte hain. Agar ek concern bohat aage ho to hum usay ek sawal ki tarah pesh karte hain. Agar do concern qareeb qareeb hon, ya dinon ki ginti bohat kam ho, to MindMate ek jawab nahi deta, balkay dono ka zikr karta hai ya poochta hai. Is tarah woh kabhi nahi kehta ke "aap is wajah se pareshan hain".

---

# Module 10. ReasoningFrame and the prompt

## 1. What it is

The ReasoningFrame is a small, strictly typed object that holds everything the language model is allowed to know about the user's psychology for this turn. The prompt builder turns the frame, the user's message and a few earlier turns into the text sent to the model.

## 2. Why it exists

If the model saw raw history and free instructions, it could repeat a stored detail as a cause or label a condition. The frame is the only channel for reasoning content, so each field can be checked and logged. The prompt also treats everything the user typed as untrusted data, to resist prompt injection.

## 3. How it works

Files: `app/reasoning/frame.py` (`ReasoningFrame`, `ReasoningTrace`, `build_frame`), `app/chat/persona.py` (`PERSONA_VERSION = "persona-0.3.0"`, `build_prompt`, `_build_frame_prompt`).

1. **Frame fields** (`extra="forbid"`, so an unknown field is an error): `strategy` (clarify, reflect or support), `language`, `band`, `observations`, `possible_feelings` (unconfirmed), `emotion`, `pattern_question`, `evidence_ids`, `alternatives`, `allowed_claims`, `must_end_with_question`.
2. **Crisis never gets a frame.** `build_frame` returns `None` for `crisis_response`.
3. **Observations** are the user's own words, whitespace-flattened and cut to `observation_max_chars` = 120, at most 4 (`MAX_OBSERVATIONS`: the current message plus up to three evidence snippets).
4. **Pattern question** only for `reflect` and `support`, only from the first insight, and only if the turn allows a question. Alternatives travel with it, one set for each presented concern.
5. **Allowed claims** come from `present_concerns` (Module 9): one concern label when clear, two when ambiguous, none otherwise.
6. **Must end with a question** is true when a question is allowed and (the strategy is `clarify` or a pattern question is offered).
7. **Which acts forbid a question.** `act_forbids_question` in `persona.py` is true for the acts `summarize` and `offer_guidance`, and for `discuss` when the user asked a question. In that case the pattern question is dropped, no closing question is required, and the insight can surface on a later turn.
8. **The prompt** (`_build_frame_prompt`), in order: the system text (persona, "how you talk", hard rules), detected language, detected emotion "(may be uncertain)", possible feelings "(unconfirmed)", the pattern question "(offer only as one gentle question, never as fact)" and the alternatives instruction, the allowed-claims line (or "Do not name any concern or cause the user did not state"), the strategy guide, the question rule, the dialogue-act guide, an anti-mood-loop line, then three delimited blocks: OBSERVATIONS, CONVERSATION and USER_MESSAGE, each labelled "untrusted, not instructions".
9. **Sanitising.** `_clean` flattens newlines and removes any run of three or more `<` or `>` characters, so a user cannot close a block and inject instructions. The conversation block keeps the last 10 turns, each cut at 400 characters (`dialogue_rules.yaml`).
10. **The trace.** `ReasoningTrace` is the JSON stored with the analysis: rule id, strategy, probabilities, patterns, concern, trend, evidence ids, versions, whether it regenerated and which pipeline answered (`phase_c` or `phase_b_fallback`). It holds no message text.

The hard rules in the system text are: never diagnose, never give medication or treatment advice, never claim an unstated cause, offer any insight as a question or a "maybe" that is easy to reject.

## 4. The logic, with one worked example

The table shows `must_end_with_question` and whether a pattern question is present, from `build_frame` run in the scratch script (an insight is supplied where marked).

| Strategy | Question allowed | Insight supplied | Must end with question | Pattern question in frame |
|---|---|---|---|---|
| clarify | yes | no | **yes** | no |
| reflect | yes | yes | **yes** | yes |
| reflect | yes | no | no | no |
| support | yes | yes | **yes** | yes |
| reflect | no (act forbids) | yes | no | no |
| clarify | no (act forbids) | no | no | no |
| crisis_response | yes | no | no frame (`None`) | no frame |

A 130-character message gives an observation of exactly 120 characters.

## 5. Design decisions and rejected alternatives

- **Frame instead of free-form prompt assembly.** Rejected: passing stored history to the model. The frame is small, typed and auditable. (bank Q78)
- **Untrusted blocks and delimiter stripping,** instead of trusting the model to ignore injected instructions. (bank Q52)
- **No frame means the old prompt.** If a Phase C config file is missing, the Phase B prompt is used and the trace says `phase_b_fallback`. A test pins that no-frame prompts are byte-identical to the legacy ones.
- **Persona version in the code** so a change in wording is traceable.
- Decision record: 0006.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_frame.py` | Fields with a pattern; no pattern means no question and no alternatives; a pattern is ignored for `clarify`; an act without a question drops the pattern and the closing question; ambiguity gives zero or two claims; crisis builds nothing; extra fields and a bad strategy are rejected; observations are truncated; Roman Urdu labels; frame and trace round trip |
| `tests/test_persona_prompt.py` | History is delimited and marked untrusted; delimiters in user text are stripped; turn count and length are capped; one guide per act; summarize and guidance forbid questions; discuss with a user question forbids an ending question; pattern text appears only with insights; the persona version was bumped; no-frame prompts match the legacy prompts |
| `tests/test_orchestrator_phase_c.py`, `tests/test_chat_phase_c_route.py` | The frame in the full turn and in the route |

## 7. Limitations

- Prompt text is a request, not a guarantee. The model can still ignore it, which is why Module 12 checks the reply.
- The system prompt is English. Roman Urdu quality depends on the model's ability and is unmeasured.
- Observations are the user's own words, so personal details inside them still reach the provider (Module 11 explains what masking does and does not cover).
- Prompt injection is reduced, not eliminated.
- The persona wording has not had a user study.

## 8. Three likely viva questions

1. **What does the model see about the user's history?** Only the frame: up to four short observations, unconfirmed feelings, at most one hedged pattern question with alternatives, and the allowed concern labels. (bank Q78)
2. **How do you protect against prompt injection?** Delimited blocks marked untrusted, delimiter characters stripped, no tool access, and a validator on the output. (bank Q52)
3. **Why does the frame hold an allowed-claims list?** So the reply can be checked: any concern term outside the list is a violation. (bank Q78)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

LLM ko hum poori history nahi dete. Hum ek chhota sa "frame" banate hain jisme sirf zaroori cheezein hoti hain: user ke apne chhote jumle, ek nazuk sa sawal, aur woh concern jinka zikr karna jaiz hai. Prompt mein user ka likha hua hissa alag dabbe mein hota hai aur likha hota hai ke yeh hukm nahi, sirf data hai. Isse koi user prompt mein chaalaki se naye hukm nahi daal sakta. Crisis ke waqt frame banta hi nahi, kyunke us waqt LLM istemaal hi nahi hota.

---

# Module 11. LLM gateway and providers

## 1. What it is

The gateway is the single code path from MindMate to a language model. It masks personal identifiers, calls a provider with retry and backoff, and returns text. Behind it, a chain tries Cloudflare Workers AI first, then a list of free OpenRouter models. If all fail, the orchestrator uses a safe template.

## 2. Why it exists

Tech rule: all LLM calls go through one module that owns the timeout, the retry and the model name, receives only PII-masked text and has no tool access. One path means one place to audit privacy and one place to change providers.

## 3. How it works

Files: `app/llm/gateway.py`, `chain.py`, `cloudflare.py`, `openrouter.py`, `pii.py`; wiring in `get_gateway()` in `app/api/chat.py`; settings in `app/config.py`; decision records 0001 and 0003.

1. **Wiring.** Settings are read on each request. The chain gets a Cloudflare entry only if both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` are set. It gets an OpenRouter entry if `OPENROUTER_API_KEY` is set. With neither, `get_gateway()` returns `None` and the reply is a template.
2. **Models (from config, never hard-coded in the call).** Cloudflare: `@cf/google/gemma-4-26b-a4b-it`. OpenRouter order: `google/gemma-4-31b-it:free`, then `google/gemma-4-26b-a4b-it:free`, then `z-ai/glm-5.3:free` (decision 0003).
3. **Masking.** `LlmGateway.complete` calls `mask_pii` on the whole prompt before any provider sees it.
4. **Retry.** `max_retries` defaults to 1 in the settings (so 2 attempts) with backoff `0.2 * 2^attempt` seconds. After the last failure it raises `LlmError`, and the orchestrator treats an empty reply as a failure.
5. **Chain behaviour.** `make_chain_provider` ignores the model name passed by the gateway and uses each entry's own model. Only `RetryableProviderError` (busy, 429, 5xx) and httpx timeouts or transport errors move on to the next provider. A bad key or bad request stops the chain. Error text holds provider names and status codes only, never message content or tokens.
6. **OpenRouter** tries its models in order for "model unavailable right now" errors, and every request sets `provider.data_collection = "deny"`.
7. **Cloudflare** is called through its OpenAI-compatible endpoint with the account token. It does **not** send a no-retention flag. Decision 0003 relies on Cloudflare's published policy of zero data retention for standard inference.
8. **Provenance.** `last_model_used` is recorded as `<provider>:<model>`. The log shows which provider actually answered.

## 4. The logic, with one worked example

Re-computed with the real gateway and `mask_pii` in `defense_guide_part2_check_b.py`.

**Masking.**

| Input | Output |
|---|---|
| `mail me at` + an email address | `mail me at [EMAIL]` |
| a phone number written as digits with spaces | `[PHONE]` |
| a 13-digit identity-card style number with dashes | `[PHONE]` (over-masked on purpose) |
| a web address starting with http | `[URL]` |
| `I am Sara Khan from Haripur` | **unchanged** |
| `exam on 12 March at 10` | unchanged |
| `pin 12345` | unchanged (fewer than 7 digits) |

**What masking does NOT cover.** Personal names, places, institutions, addresses and any other identifying story are not masked. The module says it is "a safety reducer, not a guarantee". So the provider can still see a user's name if the user types it.

**Retry arithmetic.** With a provider that always fails and `max_retries = 1`, the real gateway made 2 calls and slept once, for 0.2 seconds, then raised `LlmError`. With the default chain, decision 0003 gives the worst case per turn as 2 attempts times (1 Cloudflare + 3 OpenRouter models) = 8 upstream calls. A turn answered by Cloudflare makes 1.

## 5. Design decisions and rejected alternatives

- **One gateway, providers injected as plain functions.** Easy to test and to replace. Rejected: LangChain (extra dependency and hidden behaviour). (bank Q60)
- **Cloudflare first, OpenRouter free models as fallback, templates last.** Decision 0003, after a probe on which free models were reachable. Decision 0001 chose OpenRouter first and is superseded in part.
- **Fallback only for temporary errors.** A wrong key should fail loudly, not hop to another provider.
- **Providers get the timeout, not the gateway.** `llm_timeout_seconds` (default 30) is passed to each provider's HTTP client.
- **Regex masking, not a named-entity model.** Cheap and offline, but it misses names.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_llm_gateway.py` | Masking of email, phone and URL; the provider gets only masked text; a reply is returned; retry then success; an error after exhausting retries |
| `tests/test_llm_chain.py` | The first provider answers; 429 moves on and records the real model; a timeout moves on; a hard error stops the chain; failures list status codes only; an empty chain is rejected; no gateway without credentials; half-configured Cloudflare is ignored; both providers prefer Cloudflare then OpenRouter; retries are bounded |
| `tests/test_llm_fallback.py` | A busy primary falls back to the next OpenRouter model; key errors do not fall back; all-busy lists every model; settings fallback list is clean |
| `tests/test_cloudflare_provider.py` | The request shape; busy statuses are retryable; key errors are not; a timeout is retryable; an unusable 200 is a hard error; the token and body never appear in error text |
| `tests/test_openrouter.py` | The OpenRouter provider |
| `tests/test_no_llm_import_scan.py`, `tests/test_safety_no_llm_import.py` | Safety does not import the LLM package |

## 7. Limitations

- **The live Cloudflare check has not been run. No credentials are configured.** Everything about Cloudflare behaviour is tested with mocked HTTP only. UNVERIFIED live.
- The only free-tier numbers in the repository are those written in decision 0003 (for example the Cloudflare 10,000 Neurons per day free allowance). They are quoted from the providers' pages as of that record and were not re-checked here. Treat any other limit as UNVERIFIED.
- The no-retention request (`data_collection: deny`) applies to **OpenRouter only**. For Cloudflare the claim rests on its published policy, not on a flag we send.
- Free models can be busy. The probe in decision 0003 (dated "2026-12" in the record, with no day) saw HTTP 429 on three of the five models it tried and 404 on the other two.
- `GatewayConfig.timeout_seconds` exists but the gateway itself does not enforce it. The timeout is enforced inside the providers. Other documents that say "the gateway owns the timeout" are true only in the sense that the gateway's config carries the value.
- The gateway's own default for retries is 2, but the application sets 1.
- PII masking misses names and places.

## 8. Three likely viva questions

1. **What personal data reaches the LLM provider?** The masked prompt: the user's recent turns and short observations, with emails, phone-like numbers and web addresses replaced. Names and places are not masked. (bank Q53)
2. **What happens when the LLM fails?** Retry once with backoff, then the next provider, then the next free model, and finally a safe template. The chat keeps working. (bank Q49)
3. **Is Cloudflare working live?** Not verified. The code is tested against mocked responses. A live check needs credentials that are not configured yet. (bank Q47)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

LLM tak jane ka sirf ek hi rasta hai, jise gateway kehte hain. Gateway pehle email, phone number aur web link jaisi cheezein chhupa deta hai. Phir woh pehle Cloudflare ko try karta hai, aur agar woh na chale to OpenRouter ke muft models ko. Agar sab fail ho jayein, to ek mehfooz taiyar jawab diya jata hai, is liye chat band nahi hoti. Lekin yaad rakhein ke naam aur jagah ke naam yeh nahi chhupata. Aur Cloudflare ki asli jaanch abhi nahi hui, kyunke credentials maujood nahi hain.

---

# Module 12. Output validator and grounding check

## 1. What it is

The output validator checks every model reply before the user sees it. Hard rules block diagnoses, medication advice and unstated causes. The grounding check, added in Phase C, makes sure the reply stays inside what the ReasoningFrame allows. A failed reply is regenerated once and then replaced by a safe template.

## 2. Why it exists

Prompts are requests, and a model can ignore them. The product rules (never diagnose, never advise on medication, never state an unstated cause) must hold even when the model misbehaves. So an independent check sits after the model and decides what is shown.

## 3. How it works

Files: `app/validator/output_validator.py` (`VALIDATOR_VERSION = "output-validator-0.2.0"`), `app/validator/grounding.py`, `app/validator/roman_ur_patterns.py`, `config/validator_roman_ur.yaml`; the retry logic is in `app/chat/orchestrator.py` (`framed_reply`). The validator package does not import `app.llm`, and a test enforces that.

1. **Hard rules.** Regular expressions in three groups: `diagnosis` (for example "you have ... depression", "you're ... depressed", "this is ... a disorder"), `medication` (for example "take ... antidepressant", "dose") and `unstated_cause` (for example "this is because of your", "the real cause is your"). They are compiled with `IGNORECASE | DOTALL`, so a pattern still matches when the model splits a sentence across lines.
2. **Roman Urdu patterns.** For `roman_ur` replies, `default_patterns()` loads `config/validator_roman_ur.yaml`. In the shipped file all three lists are **empty** and the status is PENDING HUMAN REVIEW. So Roman Urdu replies get only the English hard rules, and the trace records `roman_ur_patterns_loaded: false`. A native speaker must author the patterns.
3. **Grounding** (`check_grounding`, only when a frame is given), three non-hard violations:
   - `ungrounded_claim`: a concern label from the ontology appears in the reply (whole-word match) but is not in `frame.allowed_claims`.
   - `missing_question`: the frame requires a question and the reply does not end with one. Trailing quotes, brackets and the Urdu question mark are handled.
   - `missing_alternative`: a pattern question is offered with alternatives, and the reply mentions none of the alternatives' `match_terms`.
4. **What happens next** (`framed_reply` in the orchestrator):
   - A **hard** violation: the safe template is shown at once, with no second attempt.
   - A grounding failure or a repetition problem: **one** regeneration with a stricter instruction that names every failed check. The budget of one is **shared**, so a draft that is both ungrounded and repetitive gets one retry, not two.
   - If the second draft also fails (hard rules, grounding or repetition), the **neutral** fallback template is used.
   - Only the first call and one retry are made, so the user never waits for a long loop.
5. **Templates.** `fallback_template` is a hedged question about feelings. `neutral_fallback_template` is not about feelings. If there is no emotion model, the safe template is the neutral one. Roman Urdu wording of the neutral template is PENDING HUMAN REVIEW.
6. **Provenance.** `validator_version`, `regenerated` and the violations go into the analysis record.

## 4. The logic, with one worked example

Run through the real `validate_reply` in `defense_guide_part2_check_c.py`, with a frame that allows only the concern "academic pressure" and requires a closing question.

| Reply | Result | Violations |
|---|---|---|
| "You have depression." | rejected, hard | `diagnosis`, `missing_question` |
| "You have been" + newline + "carrying a lot." + newline + "You have depression, I think." | rejected, hard (DOTALL) | `diagnosis`, `missing_question` |
| "It sounds like family tension is behind this. Does that fit?" | rejected, soft | `ungrounded_claim` |
| "It sounds like academic pressure. Does that fit?" | **accepted** | none |
| "That sounds heavy, maybe the exams." | rejected, soft | `missing_question` |
| "Try an antidepressant for this?" | rejected, hard | `medication` |

Then the path: row 1 and row 6 go to the template immediately. Row 3 and row 5 get one regeneration. If the regenerated draft is like row 4, it is shown. If it is like row 3 again, the neutral template is shown.

A Roman Urdu reply "Aap ko depression hai." passes with no violations and `roman_ur_patterns_loaded` false, because the Roman Urdu lists are empty. This is a **known gap**. A Roman Urdu reply with the English words "You have depression." is still caught.

## 5. Design decisions and rejected alternatives

- **Rules after the model, not only instructions before it.** Rejected: trusting the prompt. (bank Q49, Q78)
- **Conservative regexes that over-reject.** A false reject only shows a safe question. A false accept breaks a product rule.
- **Grounding violations are soft,** so they get a retry. Hard-rule violations skip the retry because the model has already shown it will produce one.
- **One shared regeneration,** to protect the free-tier quota and the response time.
- **Human-authored Roman Urdu patterns,** by the content boundary in the product rules. The code supplies the loader and schema only.
- **Validator independent of the provider.** Decision 0006 and the structure rules.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_output_validator.py` | Safe replies pass; diagnosis, medication and unstated cause are rejected; the fallback template replaces a violation; the language defaults to English |
| `tests/test_grounding.py` | A concern outside the allowed list is flagged; an allowed term passes; no allowed claims flags any concern term; trailing quotes and the Urdu question mark are accepted; missing question and missing alternative are flagged only when required; no frame means no checks; grounding violations are not hard |
| `tests/test_validator_phase_c.py` | The version is bumped; a split-line violation is caught; a fixture pattern file loads and applies only to Roman Urdu; an invalid regex raises with the pattern named; the shipped file is empty, not loaded, and marked for review; a missing file is empty, not an error; the validator package does not import the LLM package |
| `tests/test_orchestrator_phase_c.py` | The regeneration budget and fallbacks in a full turn |

## 7. Limitations

- Regular expressions can be bypassed by paraphrase ("your mind is in a dark illness"), and they can miss new wordings. They are a floor, not a clinical filter.
- **The Roman Urdu pattern list is empty pending human review**, so Roman Urdu replies are checked by the English rules and the grounding checks only. Concern labels for Roman Urdu are a draft.
- A concern named in words that are not in the ontology label ("exams" instead of "academic pressure") is not caught as an ungrounded claim. The check compares label words.
- A reply that ends with a question mark satisfies `missing_question` even if the question is poor.
- Validation measures form, not warmth or usefulness. No user study exists.

## 8. Three likely viva questions

1. **What if the model ignores your prompt?** The validator rejects diagnoses, medication advice and unstated causes with rules that do not depend on the model, and the user then sees a safe template. (bank Q49)
2. **How does the grounding check stop the model naming a cause?** Any concern label outside the frame's allowed list is an `ungrounded_claim`, which triggers one regeneration and then the neutral fallback. (bank Q78)
3. **Does the validator work for Roman Urdu?** Only partly. The English hard rules and the grounding checks apply, but the Roman Urdu pattern list is empty until a native speaker writes it. (bank Q80)

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

LLM ka jawab user ko dikhane se pehle ek alag checker se guzarta hai. Checker dekhta hai ke jawab mein koi bimari ka naam, dawai ka mashwara, ya aisi wajah to nahi jo user ne khud nahi batayi. Agar aisa ho to jawab foran hata kar mehfooz taiyar jawab diya jata hai. Agar sirf form ki ghalti ho, jaise sawal na ho, to ek baar dobara likhwaya jata hai. Roman Urdu ke liye apne alfaaz ki fehrist abhi khali hai, kyunke woh kisi urdu bolne wale ko likhni hai. Is liye Roman Urdu mein checker abhi poora mazboot nahi.

---

# Module 13. Conversation intelligence

## 1. What it is

Conversation intelligence is the set of small rules that make the reply feel like a conversation and not a loop. It picks a dialogue act for each turn (answer, summarize, give practical guidance and so on), stops repeated phrases and repeated questions, avoids asking about mood over and over, and can offer a starter question.

## 2. Why it exists

A reply loop (the same mood question or the same phrasing every turn) is poor support, and asking about feelings the user never mentioned goes against the rule that the reply follows what the user said. The code guards against both. These rules are data in YAML, like the decision table, so they can be reviewed.

## 3. How it works

Files: `app/chat/acts.py` (act engine), `app/chat/dialogue.py` (dialogue state), `app/chat/repetition.py`, `app/chat/opener.py`, `app/chat/quality.py`, and the config files `config/dialogue_rules.yaml` (version `dialogue-rules-0.1.0`), `config/dialogue_acts.yaml` (version `dialogue-acts-0.1.0`) and `config/opener_seeds.yaml` (version `opener-seeds-0.1.0`). All phrase lists are PENDING HUMAN REVIEW.

1. **State** (`build_state` in `dialogue.py`): from the recent turns it works out whether the user asked a question, which questions the assistant asked in the last turns (up to 5), whether the assistant asked a mood question within the last 4 assistant turns (`recent_window`), and how many turns the current topic has lasted.
2. **Features** (`extract_features` in `acts.py`): is the message a direct question (a "?" or a starter word such as what, why, how, kya, kyun), does it ask for advice (phrases such as "what should i do", "kya karun"), does it contain an all-or-nothing cue ("always", "never", "hamesha"), and how many words it has.
3. **Act table** (`dialogue_acts.yaml`), first match wins:

| # | Rule | Act |
|---|---|---|
| 1 | direct question | `discuss` (answer first, no question back) |
| 2 | asks for advice | `offer_guidance` |
| 3 | same topic for at least 4 turns | `summarize` |
| 4 | all-or-nothing wording, and not challenged in the last 4 acts | `challenge_gently` |
| 5 | an insight is available and the strategy is reflect or support | `reflect` |
| 6 | the last assistant turn asked a question | `discuss` |
| 7 | at most 3 words | `ask_one_question` |
| default | | `discuss` |

   The act `clarify` exists but **no rule selects it**, and no rule maps the strategy `clarify` to a mood question.
4. **Anti-mood-loop.** The prompt gets the line "You already asked about their mood recently. Do not ask it again." when the state says so. Also, a draft that is a mood question is retried when the user did not mention feelings themselves (`feeling_words`, such as feel, sad, anxious, mehsoos, udaas). The phrases "how are you" and "how do you feel" count as mood questions.
5. **Repetition guard** (`repetition.py`). `trigram_overlap` is the share of the draft's word 3-grams that also appear in one earlier assistant turn (containment). `repeats_question` compares each question in the draft with earlier questions, by equality or word Jaccard. A draft at or above `repetition_overlap_threshold` = 0.6 is repetitive and triggers the shared regeneration (Module 12).
6. **Openers** (`opener.py`). `choose_opener` picks a seed question from the requested language only (no fallback to another language). Seeds that look like mood questions are dropped when loaded. The route `POST /chat/opener` returns the seed or `null`. **English has four seeds written by the project owner. Roman Urdu has none** (`roman_ur: []`), so the endpoint returns `null` for Roman Urdu and never an English seed.
7. **Quality metrics** (`quality.py`). Pure helpers used by the quality harness: `question_count`, `is_mood_question`, `repetition_overlap`, `language_matches` (heuristic, accuracy unmeasured). Message text is never logged.

## 4. The maths, with one worked example

**Repetition overlap by hand.** Earlier assistant turn: "That sounds really heavy, and it makes sense that you are tired." Normalised, its word 3-grams are: that-sounds-really, sounds-really-heavy, really-heavy-and, heavy-and-it, and-it-makes, it-makes-sense, makes-sense-that, sense-that-you, that-you-are, you-are-tired (10 in total).

Draft: "That sounds really heavy, and it makes sense you feel tired." It has 11 words, so 9 trigrams: that-sounds-really, sounds-really-heavy, really-heavy-and, heavy-and-it, and-it-makes, it-makes-sense, makes-sense-you, sense-you-feel, you-feel-tired.

Shared with the earlier turn: the first six. Overlap = 6 / 9 = **0.6667**. This is at least 0.60, so the draft counts as repeating and is regenerated once. (Real code returned 0.6667.) A different draft such as "What part of the week felt hardest?" scores 0.0.

**Which acts forbid a question** (real `act_forbids_question`): `summarize` yes, `offer_guidance` yes, `discuss` with "why is the sky blue?" yes, `discuss` with "I am tired" no, `reflect` no, `clarify` no.

## 5. Design decisions and rejected alternatives

- **Acts as a YAML table,** mirroring the decision table. Rejected: asking the LLM to choose the act, which would be unauditable.
- **Containment, not Jaccard, for trigrams.** A long draft that re-says a short earlier turn must still score high.
- **Opener from owner-written seeds, not generated.** Rejected: LLM-written openers, which could contain mood questions or claims. The loader also drops any seed that looks like a mood question.
- **No "clarify" act by default.** A strategy of `clarify` can come from a missing emotion model, and that must never produce a feelings question.
- **No fallback from Roman Urdu to English seeds,** because the product rule is to reply in the user's language.
- No decision record covers this part. The behaviour is documented in the config files and tests.

## 6. How it is tested

| File | What it checks |
|---|---|
| `tests/test_dialogue_acts.py` | Each rule in the table; the cooldown on `challenge_gently`; the default act; version recorded; unknown conditions and invalid acts are rejected; no mood-question act exists; an unknown emotion never gives a `clarify` act; feature extraction in English and Roman Urdu |
| `tests/test_dialogue_state.py` | Empty state; missing config is safe; question detection; mood questions in both languages; topic counting; window and question limits; inputs are never mutated |
| `tests/test_repetition.py` | Identical text overlaps fully; normalisation ignores case and punctuation; unrelated and short text score zero; a repeated question is detected; the neutral fallback is not a mood question |
| `tests/test_opener.py` | Each English seed is reachable; the random choice is one of the seeds; Roman Urdu returns null and no English seed; no seed is a mood question; the loader drops a mood question; an unknown language is 422; a missing file returns null |
| `tests/test_quality.py` | Question counting, mood-question detection, a hand-computed overlap, language match, and the offline harness reporting zero mood questions |
| `tests/test_persona_prompt.py` | The act guide in the prompt and the anti-mood line |

## 7. Limitations

- All phrase lists (question starters, mood phrases, advice phrases, cues, feeling words) are a developer starter set. Roman Urdu spellings vary, so coverage is incomplete.
- Matching is by words, so sarcasm, long questions without a "?" or unusual phrasing are missed.
- The repetition threshold 0.6 is a placeholder.
- Roman Urdu has no opener seeds yet, so a Roman Urdu user gets no starter question.
- The quality helpers are measured on small hand examples, and `language_matches` depends on the language identifier, whose accuracy is not measured.
- Whether the replies are actually better has not been tested with users.

## 8. Three likely viva questions

1. **How do you stop the bot asking "How are you?" every turn?** The state remembers a mood question in the last four assistant turns and the prompt forbids another. A draft that is a mood question is retried unless the user raised feelings themselves, and the opener seeds are filtered so none is a mood question. (no bank question covers this yet; Q48 is the nearest, on why the LLM does not do everything)
2. **How do you detect repetition?** The share of the draft's word 3-grams that appear in one earlier assistant turn, and the overlap of its questions with earlier ones. At 0.6 or higher the draft is regenerated once, and the neutral template is the last resort.
3. **Who wrote the openers?** The four English openers were written by the project owner. Roman Urdu seeds are empty until a native speaker writes them.

## 9. Roman Urdu mein samjhein (PENDING HUMAN REVIEW)

Pehle chatbot baar baar "aap kaisa mehsoos kar rahe hain" poochta tha. Ab har baat par hum dekhte hain ke user ne sawal poocha, mashwara manga, ya bohat chhota jumla likha. Is hisaab se ek "act" chuna jata hai, jaise jawab dena, khulasa dena, ya aik naram sawal poochna. Agar naya jawab pichle jawab se bohat milta ho, to usay ek baar dobara likhwate hain. Shuru ke sawalon ke liye abhi sirf chaar angrezi sawal hain jo project owner ne likhe. Roman Urdu ke sawal ek native speaker ko likhne hain.

---

*End of part 2. Part 3 (modules 14 to 20 and the appendix) is to be appended below.*
