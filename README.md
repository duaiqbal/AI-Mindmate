# MindMate AI

A non-diagnostic, multilingual (English and Roman Urdu) well-being chat web app.
Final Year Project, University of Haripur. Urdu script is out of scope.

> MindMate is a wellness support tool. It never diagnoses, never labels a user
> with a condition, and never gives medication or treatment advice. See
> `.kiro/steering/product.md` for the full product rules.

## Repository layout

```
mindmate/
  backend/    FastAPI app, YAML config, lexicons, tests, tools
  ml/         data, models (fetch scripts + manifests), eval, export (model files, gitignored), notebooks
  frontend/   Vite + React + TypeScript app
  supabase/   SQL migrations (schema + Row Level Security)
  docs/       master plan, decisions, eval reports, data manifest, defense/
```

See `.kiro/steering/structure.md` for the full tree, and
`mindmate/docs/defense/MindMate_AI_Master_Technical_Documentation.md` for the
complete technical description and current status.

## Prerequisites

- Python 3.11 or newer (CI uses 3.11; development uses 3.12)
- Node.js 22 and npm (the version used in CI)
- Git
- Supabase CLI, only for the local database (the app does not connect to it yet)

## Setup

### 1. Environment variables

Copy `.env.example` to `mindmate/backend/.env` and fill in real values.
Never commit `.env`. Without `OPENROUTER_API_KEY` the chat answers with safe
template replies.

### 2. Backend

```
cd mindmate/backend
python -m venv .venv
# Windows:      .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate
pip install -e ".[dev,ml]"
pytest
uvicorn app.main:app --reload
```

The `ml` extra installs the CPU-only emotion inference packages
(`onnxruntime`, `tokenizers`). See `mindmate/docs/decisions/0002-emotion-inference-deps.md`.

### 3. Emotion model files (not stored in git)

```
cd mindmate
python ml/models/fetch_models.py
python ml/models/check_model.py
```

This downloads the pinned English model (about 125 MB) into `mindmate/ml/export/en/`
and checks it. Without these files the chat still runs, and every message is
treated as low confidence ("clarify").

### 4. Frontend

```
cd mindmate/frontend
npm install
npm run dev      # http://localhost:5173
npm run test
```

### 5. Database (optional for now)

```
cd mindmate
supabase start
supabase db reset
```

### If drive C: is full (Windows)

npm, pip and Python write caches and temporary files to C: by default. To use
another drive for the current terminal session:

```
$env:TEMP = "D:\mm-dev\tmp"; $env:TMP = "D:\mm-dev\tmp"
$env:npm_config_cache = "D:\mm-dev\npm-cache"
$env:PIP_CACHE_DIR = "D:\mm-dev\pip-cache"
```

## Safety and honesty rules (summary)

- The `backend/app/safety` layer never imports from `backend/app/llm`
  (enforced by a test).
- Crisis responses are fixed and pre-written; the LLM is not called on the
  crisis path. Helplines come from the `crisis_resources` table and are never
  hard-coded or invented.
- Unknowns (datasets, licenses, helplines, free-tier limits) are marked
  UNVERIFIED in `mindmate/docs/data_manifest.md`.

## Development workflow

Spec-driven, one task at a time. See `.kiro/specs/` for phase specs and
`.kiro/steering/` for product, tech and structure guidance.