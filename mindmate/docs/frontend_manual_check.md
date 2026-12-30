# Frontend manual check

For the owner. Plain steps, PowerShell on Windows. Project root: `D:\MindMate FYP Project`.
You only need two PowerShell windows. Nothing here writes to C:.

## 1. One-time setup notes

- The backend virtual environment is at `mindmate\backend\.venv`.
- Keep temp files and the npm cache on D:. Run this in **every** new PowerShell window first:

```powershell
New-Item -ItemType Directory -Force D:\mm-dev\tmp, D:\mm-dev\npm-cache, D:\mm-dev\pytest-tmp | Out-Null
$env:TEMP = 'D:\mm-dev\tmp'
$env:TMP = 'D:\mm-dev\tmp'
$env:npm_config_cache = 'D:\mm-dev\npm-cache'
```

- Do not use `npx`. Use the scripts in `node_modules\.bin`.
- Your laptop may freeze under load. Run one command at a time.

## 2. Start the backend (window 1)

```powershell
cd 'D:\MindMate FYP Project\mindmate\backend'
$env:APP_ENV = 'development'
$env:AUTH_MODE = 'dev-anonymous'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

- It listens on `http://localhost:8000`.
- The default allowed browser origin (`CORS_ALLOW_ORIGINS`) is `http://localhost:5173`, which is the Vite dev port. Open the app on `localhost`, not `127.0.0.1`, or the browser blocks the calls.
- `AUTH_MODE=dev-anonymous` only works when `APP_ENV=development`.
- Without `SUPABASE_DB_URL` the backend uses the in-memory store. Everything is lost when you stop it.
- Without LLM keys (`OPENROUTER_API_KEY`, or the Cloudflare pair) replies come from safe templates.
- The backend reads `mindmate\backend\.env` if it exists. Check what is in it before you start.

## 3. Start the frontend (window 2)

Run the temp and cache lines from section 1 first, then:

```powershell
cd 'D:\MindMate FYP Project\mindmate\frontend'
$env:VITE_SUPABASE_URL = ''
$env:VITE_SUPABASE_ANON_KEY = ''
$env:VITE_API_BASE_URL = 'http://localhost:8000'
node_modules\.bin\vite.cmd
```

- Open `http://localhost:5173`.
- Blank `VITE_SUPABASE_*` means dev mode: no login, the backend sees an anonymous dev user.
- In dev mode every endpoint goes to the real backend. Only two chat messages are faked (see Talk below).
- `VITE_API_BASE_URL` has no default proxy. Without it the page calls its own port and fails.

**Sample mode, no backend needed.** Everything is SAMPLE data. Pick a scene with `?scene=`.

```powershell
cd 'D:\MindMate FYP Project\mindmate\frontend'
node_modules\.bin\vite.cmd --mode screenshot
```

Then open one of these scenes: `http://localhost:5173/?scene=insight`, `?scene=crisis`, `?scene=empty` or `?scene=trend`.

## 4. What to check on each screen

Check each screen in both themes (Dawn light, Dusk dark) and both languages (English, Roman Urdu). Switch in Settings.

**Talk**
- Type `/sample-insight` and send. A SAMPLE insight card appears with its evidence and the option to say "that's wrong".
- Type `/sample-crisis` and send. The fixed crisis reply shows with the helpline area. No phone numbers appear unless the `crisis_resources` table has them.
- Send a normal message. A reply arrives (a template if no LLM keys). The reply language matches yours.
- Press Tab from the top. Focus moves in a sensible order: navigation, message box, Send. A visible focus ring shows every time.
- In Roman Urdu, no English fragments appear in the interface text.

**Check-in**
- Pick a mood and submit. Today's check-in shows in the list.
- Reload. In the real backend with the in-memory store the entry stays until you stop the backend.
- Tab reaches every mood option and the submit button. Space or Enter selects.
- The text is the same size and readable in Dawn and Dusk.

**Patterns**
- With little data, an honest empty state shows. It does not invent patterns.
- Any insight is worded as a question and shows its evidence.
- Saying "that's wrong" on an insight is accepted and the card updates.
- No condition names or causes the user did not state.

**Trends**
- The chart and the table (with a Check-ins column) show the same numbers.
- Switching the range changes the chart.
- Dawn and Dusk colours both stay readable. The chart is not the only way to read the values.
- Narrow the window to phone width. Nothing is cut off.

**What I remember**
- Add a memory item. It stays after a refresh (real backend).
- Delete one item. It disappears at once.
- The copy does not claim replies use the list unless that is true.
- Export and delete controls are easy to find.

**Settings**
- Switch Dawn, Dusk and system. The choice survives a reload.
- Switch English and Roman Urdu. All labels change.
- Export my data downloads a file. Delete my data asks for confirmation first.
- Tab order follows the visual order.

**Help now**
- It opens from every screen in one click.
- It shows the fixed text. Helplines come from the `crisis_resources` table. No invented numbers or links appear.
- In Roman Urdu the text is Roman Urdu.

**Consent**
- A new user sees consent before chat.
- The copy does not promise anything about Cloudflare data retention (not yet verified).
- Accept and decline both work. Tab reaches both buttons.

**Login** (shows only when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` hold real values and you are signed out; the dev mode above skips it. The 10 PNGs in `mindmate/docs/defense/screens/` and the capture run in `D:\mm-dev\screens\full42` also cover it.)
- The form labels are clear and Tab goes email, password, submit.
- A wrong password shows a plain error.
- Dawn, Dusk and Roman Urdu all render without overflow.

## 5. Re-run the automatic checks

One command at a time. Run the temp and cache lines from section 1 first.

Frontend, from `D:\MindMate FYP Project\mindmate\frontend`:

```powershell
node_modules\.bin\vitest.cmd run --maxWorkers=2 > D:\mm-dev\tmp\fe-tests.log 2>&1; Get-Content D:\mm-dev\tmp\fe-tests.log -Tail 15
node scripts/screenshots.mjs --quick
npm run check:budget
npm run check:dist
```

`check:dist` and `check:budget` need a production build first (`npm run build`).

Backend, from `D:\MindMate FYP Project\mindmate\backend` (one test file as an example):

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_cors.py -p no:cacheprovider --basetemp=D:\mm-dev\pytest-tmp\cors > D:\mm-dev\tmp\be-tests.log 2>&1; Get-Content D:\mm-dev\tmp\be-tests.log -Tail 15
```

Replace `tests/test_cors.py` with the file you want. Do not run the whole suite at once on this laptop.

## 6. Release blockers

All of these must be true before any real user touches the app.

- [ ] The `crisis_resources` table is filled by people and reviewed. Nobody (including the code) may invent helplines.
- [ ] The human-authored crisis lexicon exists at `mindmate/backend/lexicons/crisis_lexicon.json` and has been reviewed. It does not exist yet.
- [ ] The fixed crisis prefix in `mindmate/backend/app/safety/detector.py` has a recorded human review.
- [ ] All Roman Urdu UI strings are reviewed (`mindmate/docs/roman_urdu_ui_review.md`, 247 keys).
- [ ] Every content file marked PENDING HUMAN REVIEW is reviewed: topic cues, concerns, alternatives, the Roman Urdu validator patterns, and the emotion taxonomy.
- [ ] Roman Urdu opener seeds are written (`opener_seeds.yaml` has none, so Roman Urdu users see an empty state).
- [ ] A live Supabase project exists and RLS is checked on every user table.
- [ ] Cloudflare data-retention behaviour is verified. The consent copy no longer promises it.

## 7. Stop everything

Press `Ctrl+C` in both PowerShell windows.
