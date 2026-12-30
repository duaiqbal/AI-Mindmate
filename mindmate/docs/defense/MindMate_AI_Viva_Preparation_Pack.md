# MindMate AI: Viva Preparation Pack

For the two students presenting: Aleesha Iftikhar and Tooba Iqbal (The University of Haripur, Final Year Project). Status at commit `ec26418`. Every number below was read from the source file named next to it. Where a fact is unconfirmed it is marked **UNVERIFIED**. Companion documents: `MindMate_AI_Master_Technical_Documentation.md` (the reference), `MindMate_AI_Viva_Question_Bank.md` (full answers), `MindMate_AI_Architecture_Diagrams.md`, `MindMate_AI_Implementation_Roadmap.md`.

Test counts are the ones recorded at the frontend checkpoint. This pack was written without re-running tests, so **re-run the commands you plan to show before the viva** and correct any number that changed.

---

## 1. The two-minute pitch

> "MindMate AI is a wellness chat app for English and Roman Urdu speakers. It helps a person reflect on how they feel. It is a companion, not a clinician: it never diagnoses, never gives medication or treatment advice, and never states a cause the user did not state.
>
> Three things make it different from an ordinary chatbot. First, every emotion guess carries a calibrated confidence, and when confidence is low the app asks a question instead of guessing. Second, safety is a separate layer that the language model cannot influence: the code that handles a crisis is not allowed to import the LLM code, a test enforces that, and a crisis reply is fixed text with helplines read from a database table, never invented. Third, when MindMate notices a pattern across days, it offers it as a question, shows the user's own words as the evidence, and accepts 'that's not right' at once.
>
> What is built: the English emotion model with calibration, a rule-based Roman Urdu normaliser, the decision table, the reasoning over stored history, login, consent, export and delete, and a finished frontend with nine screens, two themes and both languages.
>
> What is not finished, and we say so first: the Roman Urdu emotion model, the crisis phrases and helplines, which people must write and verify, memory tiers, and a run against a live Supabase project. Our weighted estimate is about 72% complete. Thank you; we are happy to take questions."

(Estimate source: master document section 2.5, 72.4. Say "estimate", not "measurement".)

---

## 2. The ten-minute demo script

Use sample mode, so the demo works without internet, without a backend and without an LLM key. Everything on screen is SAMPLE or PLACEHOLDER data, and you must say so.

### 2.1 Setup (do this before the panel enters; commands from `mindmate/docs/frontend_manual_check.md`)

Run in **every** new PowerShell window first:

```powershell
New-Item -ItemType Directory -Force D:\mm-dev\tmp, D:\mm-dev\npm-cache, D:\mm-dev\pytest-tmp | Out-Null
$env:TEMP = 'D:\mm-dev\tmp'
$env:TMP = 'D:\mm-dev\tmp'
$env:npm_config_cache = 'D:\mm-dev\npm-cache'
```

Then, in one window:

```powershell
cd 'D:\MindMate FYP Project\mindmate\frontend'
node_modules\.bin\vite.cmd --mode screenshot
```

Open the scenes in a browser on `localhost` (not `127.0.0.1`):

- `http://localhost:5173/?scene=insight`
- `http://localhost:5173/?scene=crisis`
- `http://localhost:5173/?scene=empty`
- `http://localhost:5173/?scene=trend`

Do not use `npx`. Rehearse once: the screenshot script opens `/talk?scene=insight` and `/trends?scene=trend` (`frontend/scripts/screenshots.mjs`), so if a scene is lost after you click a navigation link, re-open the address with `?scene=` typed in. Whether the scene survives in-app navigation is **UNVERIFIED**, and so is which screen the bare `/?scene=` address opens first.

### 2.2 Script

| Time | Do | Say |
|---|---|---|
| 0:00 to 1:00 | Open `?scene=insight`. Point at the "Help now" link, the navigation and the Dawn and Dusk themes. | "This is sample mode: nothing here is real user data. Help now is on every screen, even before login and consent, because a person in distress should not meet a gate." |
| 1:00 to 3:00 | In Talk, send any short message. A SAMPLE insight card appears. Open "How was this worked out?". Open "Why this reply?". Press "That's not right". | "The insight is a question, never a statement. It shows the user's own words with dates as evidence. 'Why this reply?' uses plain hedged words and never shows a confidence number or a raw label. 'That's not right' is accepted at once and the correction is stored on the server." |
| 3:00 to 4:00 | Open Check-in. Pick a mood. | "A five-point labelled scale. No streaks, no praise, no emoji. A test checks that." |
| 4:00 to 5:00 | Open `?scene=trend`, then Trends. Open the statistics disclosure. | "One hedged sentence from a Mann-Kendall rank test. The test is non-parametric because ratings are ordinal and few. The chart is not the only way to read it: there is a table." |
| 5:00 to 6:30 | Open `?scene=crisis`, send a message. Show the fixed text and the resource card. | "The crisis reply shows only the backend's fixed text and real resources. It never shows an insight or an explanation, and the LLM is never called on this path. The resource you see is a PLACEHOLDER: no phone number appears because the `crisis_resources` table is empty. People must supply and verify the helplines; we do not invent them." |
| 6:30 to 7:30 | Open Settings. Switch to Roman Urdu, then Dusk. Open What I remember. | "Both languages, same screens. The 247 Roman Urdu interface strings are a draft listed for a human reviewer (`docs/roman_urdu_ui_review.md`). Memory is visible and editable, with a two-step delete. Export and delete are in Settings." |
| 7:30 to 9:00 | Show `docs/eval_reports/frontend_traceability.md` and `docs/decisions/0007-frontend-experience.md`. | "This report maps every frontend requirement to tests. It also lists the gaps. We would rather you hear them from us." |
| 9:00 to 10:00 | Close with the limitations (section 5) and ask for questions. | "Biggest gap: Roman Urdu has no emotion model yet." |

Optional, only if asked: one backend test file, not the whole suite (the laptop may freeze). From `D:\MindMate FYP Project\mindmate\backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_cors.py -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\cors > D:\mm-dev\tmp\be-tests.log 2>&1; Get-Content D:\mm-dev\tmp\be-tests.log -Tail 15
```

### 2.3 Dev-mode path with the real backend (only if you have time to rehearse it)

Window 1, backend (development mode, in-memory store, templates unless LLM keys are set):

```powershell
cd 'D:\MindMate FYP Project\mindmate\backend'
$env:APP_ENV = 'development'
$env:AUTH_MODE = 'dev-anonymous'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

Window 2, frontend (blank `VITE_SUPABASE_*` means dev mode: no login):

```powershell
cd 'D:\MindMate FYP Project\mindmate\frontend'
$env:VITE_SUPABASE_URL = ''
$env:VITE_SUPABASE_ANON_KEY = ''
$env:VITE_API_BASE_URL = 'http://localhost:8000'
node_modules\.bin\vite.cmd
```

Open `http://localhost:5173`. In Talk, typing `/sample-insight` or `/sample-crisis` returns a SAMPLE insight or crisis reply; other messages go to the real backend. The backend reads `mindmate\backend\.env` if it exists, so check what is in it first. A live Supabase run has not been done (**UNVERIFIED**).

### 2.4 Fallback if something fails

If the server will not start, or the browser shows a blank page, open the saved screenshots in `mindmate/docs/defense/screens/` and talk through them:

| File | Shows |
|---|---|
| `talk-insight-dawn.png`, `talk-insight-dawn-en-desktop.png` | Talk with a SAMPLE insight card |
| `talk-insight-dusk-roman_ur-phone.png` | Dusk theme, Roman Urdu, phone width |
| `talk-crisis-dawn.png` | the crisis reply container |
| `check-in-dawn.png` | Check-in |
| `patterns-dawn.png` | Patterns |
| `trends-dawn.png`, `trends-dawn-en-phone.png` | Trends |
| `consent-dawn-en-phone.png` | layered consent |
| `help-dawn.png` | Help now |

These 10 files exist in that folder. They come from earlier tasks, and the 88-capture run of the last task was not copied there (`frontend_traceability.md`, 31.11), so say "saved screenshots", not "the latest run". Further fallback: the diagrams in `MindMate_AI_Architecture_Diagrams.md` (D9 frontend, D10 crisis path).

---

## 3. The ten numbers to remember

| # | Number | Meaning | Source file |
|---|---|---|---|
| 1 | 749 passed, 0 skipped | backend tests at the checkpoint | `mindmate/docs/eval_reports/frontend_traceability.md` |
| 2 | 435 passed (44 files) | frontend tests at the checkpoint | `mindmate/docs/eval_reports/frontend_traceability.md` |
| 3 | 88 | screenshot captures (themes, languages, phone and desktop), all `ok` | `mindmate/docs/eval_reports/frontend_traceability.md` |
| 4 | 722,492 B to 60,496 B | entry JavaScript before and after code splitting | `mindmate/docs/decisions/0007-frontend-experience.md` |
| 5 | 471,317 B (about 157 kB gzip) | initial JavaScript; the 130 kB target is missed; budget 518,000 B | `mindmate/docs/decisions/0007-frontend-experience.md`, target in `frontend_traceability.md` (30.5) |
| 6 | 247 | Roman Urdu interface keys awaiting human review | `mindmate/docs/roman_urdu_ui_review.md` |
| 7 | 0.7575 and 0.7104 | English accuracy and macro-F1 on the frozen test set (75.8% and 0.710 when rounded) | `mindmate/docs/eval_reports/emotion_en.md` |
| 8 | 0.1297 to 0.0234 | ECE before and after temperature scaling | `mindmate/docs/eval_reports/emotion_en.md` |
| 9 | 11 | tables, all with row level security | master document section 2.3 (`supabase/migrations/`) |
| 10 | 72.4 | weighted completion estimate out of 100 (an estimate, not a measurement) | master document section 2.5 |

Never quote a Roman Urdu performance number: none exists. Report languages separately and never pool them.

---

## 4. The fifteen most likely examiner questions

Short answers here, full answers in `MindMate_AI_Viva_Question_Bank.md`. Pattern for every answer: reason first, then evidence, then the limitation.

| # | Question | Short answer | Bank |
|---|---|---|---|
| 1 | What is MindMate and why is it not diagnostic? | A reflection companion. It never names a condition, gives medication advice or states an unstated cause; a validator checks replies. | Q1, Q3 |
| 2 | How is safety independent of the LLM? | `app/safety` cannot import `app/llm`, an AST test fails if it does, and the crisis reply is fixed text. | Q54 |
| 3 | Your crisis detector never fires. Isn't that dangerous? | Yes, today. The mechanism is built and tested; the lexicon and helplines must be written and verified by people, and we will not machine-generate them. | Q56 |
| 4 | Explain the crisis path end to end. | Safety first, fixed text, active `crisis_resources` rows, structured payload, a container that shows only that; Help now is public. | Q84 |
| 5 | Why is the Roman Urdu result missing? | The model is not converted yet, and the public Roman Urdu test set overlaps its training data, so we need an independent set. | Q38, Q90 |
| 6 | Is 75.8% inflated by an easy test set? | Possibly; ambiguous comments were excluded, so real chat is likely lower. | Q40 |
| 7 | How do you detect a pattern without inventing one? | Beta-Binomial on message-level evidence with a multiplicity correction, offered as a question with the user's own words. | Q27, Q73, Q75 |
| 8 | How do you stop the LLM stating an unstated cause? | It only receives a ReasoningFrame, and a grounding check rejects text outside what was allowed. | Q78 |
| 9 | What did the synthetic evaluation show? | The logic behaves as designed on seeded users; it says nothing about real people. | Q76 |
| 10 | Is `/v1/chat` secure? | JWT verified through JWKS, consent gate, per-user rate limit; a live Supabase run is UNVERIFIED. | Q57 |
| 11 | Why row level security? | The database enforces isolation even if application code has a bug. | Q45 |
| 12 | What if the LLM is down? | Cloudflare, then OpenRouter, then safe templates; live Cloudflare is UNVERIFIED. | Q49, Q88 |
| 13 | How did you check accessibility? | Tests per screen plus an automated harness; no screen reader, no zoom or focus-contrast test. | Q82 |
| 14 | Did you test every requirement? | No. The traceability report lists criteria with no test and criteria the code does not meet. | Q91 |
| 15 | What are your biggest limitations? | Section 5 below. | Q64, Q90 |

---

## 5. Honest limitations and how to say them

Say these before you are asked.

| Limitation | How to say it |
|---|---|
| No Roman Urdu emotion model | "Roman Urdu is half our promise and has no emotion model yet. Those messages get a clarifying question, and no pattern insight appears for them." |
| No crisis phrases and no helplines in the database | "The path that delivers help is built and tested, but the content must come from people. By our own rule we do not generate it. Until then nothing triggers and no helpline is shown." |
| Frontend criteria with no test or not met | "Our traceability report lists them. Examples with no test: keyboard and zoom checks (29.3, 29.5, 29.6), a request-error handling set (8.2 to 8.5). Not met by the code: the crisis loader with a 60-second cache, a stale fallback and a 503 answer (12.5 to 12.8), the gzip budget measurement and manifest (30.4, 30.8), and `tsconfig.test.json` (31.2). Two tests contradict their criterion (9.5 and 25.7). It is a reading of the tests, not a coverage measurement." |
| Initial JavaScript above target | "471,317 bytes, about 157 kB gzip, against a 130 kB target. The entry file is 60 kB. The owner approved a budget of 518,000 bytes and the reason is in decision 0007." |
| Roman Urdu interface text unreviewed | "247 strings are a draft waiting for a human reviewer." |
| No live Supabase run, no live-backend run by a person | "Everything is tested against mocks and an ephemeral Postgres with row level security. A live run is still to do." |
| No memory tiers | "Memory is a flat, visible, editable list. The three-tier design is planned, not built." |
| LLM live behaviour | "Cloudflare was never called live because no credentials were configured. OpenRouter free models gave 429 and 404 in a December 2026 probe. Replies fall back to safe templates." |
| Pattern logic tested on synthetic users only | "It shows the logic works as designed. It says nothing about real users." |
| No screen reader test | "We did not use a screen reader. We checked structure, keyboard use, contrast and target size with tests and a harness." |
| Reasoning content drafts | "Topic cues, concerns, alternatives and Roman Urdu validator patterns are drafts marked PENDING HUMAN REVIEW." |

---

## 6. Who did what (template for the two students to fill in)

This section is intentionally empty. Do not let anyone else fill it in. Write only what each of you actually did, and be ready to explain it.

| Area | Aleesha Iftikhar | Tooba Iqbal | Notes |
|---|---|---|---|
| Backend and API | | | |
| Safety layer and crisis path | | | |
| Language ID and Roman Urdu normaliser | | | |
| Emotion model and calibration | | | |
| Reasoning and pattern logic | | | |
| LLM gateway and validator | | | |
| Database, auth and consent | | | |
| Frontend screens | | | |
| Testing and evaluation | | | |
| Documentation and thesis | | | |
| Supervisor and human reviewers | | | |

Each of you should be able to explain any part of the system, not only your own.

---

## 7. Viva-day checklist

The day before:

- [ ] Pull nothing new; confirm `git log -1` shows the commit you rehearsed with.
- [ ] Re-run the frontend and backend tests you plan to quote (one command at a time) and correct section 3 if a number changed.
- [ ] Rehearse the demo twice, including the fallback with the PNGs in `mindmate/docs/defense/screens/`.
- [ ] Fill in section 6 together and agree who answers what.
- [ ] Charge the laptop, free space on drive C: and keep temp files on D: (the commands in section 2.1).
- [ ] Print or open `MindMate_AI_Viva_Question_Bank.md`, section 5 here and `docs/eval_reports/frontend_traceability.md`.

On the day:

- [ ] Start the sample-mode server before the panel enters; check `http://localhost:5173/?scene=insight` loads.
- [ ] Open in tabs: the four scenes, `emotion_en.md`, `frontend_traceability.md`, decision `0007`, the architecture diagrams D9 and D10.
- [ ] Close other heavy programs. Run one command at a time.
- [ ] Say "SAMPLE data" and "estimate" every time they apply.
- [ ] Do not claim any Roman Urdu result, any real-user result, any safety recall, or any live Supabase or Cloudflare result. If asked, say "not measured yet".
- [ ] Do not diagnose, give advice or invent a helpline, even as a joke or an example.
- [ ] If you do not know, say so and say where the answer is written.
