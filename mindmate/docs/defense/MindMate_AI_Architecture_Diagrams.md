# MindMate AI: Architecture Diagrams

Companion to `MindMate_AI_Master_Technical_Documentation.md` (section 4). Diagrams D1-D5 and D8 to D10 show the **current implementation** (commit `ec26418`, after Phase B, Phase C and the frontend). Diagrams D6-D7 show the **planned target**: in D6 the stages that Phase C built (S2 to S5, the frame, the grounding check, the trace) are labelled IMPLEMENTED and the rest PLANNED, and D7 is entirely PLANNED. D8 is placed after D7 so that the numbers D6 and D7 stay stable; D9 (the frontend) and D10 (the crisis path end to end) follow for the same reason. All diagrams are Mermaid and render on GitHub.

---

## D1. Current architecture (IMPLEMENTED)

```mermaid
flowchart LR
  subgraph Browser["Frontend: React 19 + Vite + TS"]
    UI["Screens (Sukoon): Login, Consent, Talk, Check-in, Patterns, Trends, What I remember, Settings, Help now (detail in D9)"]
    MSW["MSW mocks: none in production; dev mode fakes two chat triggers only; sample mode fakes every route (detail in D9)"]
  end
  subgraph API["FastAPI (backend/app/main.py)"]
    CHAT["/v1/chat (JWT, consent gate, rate limit), /v1/chat/opener (no auth)"]
    INS["/v1/insights and its correction route (JWT, consent gate)"]
    OTHER["/v1/mood, /v1/mood/entries, /v1/mood/trends (with Mann-Kendall trend), /memory, /consent, /export, /account (JWT); /v1/crisis-resources (no login, no consent)"]
    ORCH["chat/orchestrator.py respond()"]
  end
  subgraph Pipeline["In-process modules"]
    NORM["language/normalizer"]
    LID["language/identifier"]
    SAFE["safety/detector (lexicon file missing)"]
    EMO["emotion/classifier: EN int8 ONNX (RU unavailable)"]
    NUA["emotion/nuance"]
    REA["reasoning S2 to S4: evidence, insights, concerns, longitudinal/trend + stats (detail in D8)"]
    RSN["reasoning/engine + reasoning_rules.yaml (0.2.0)"]
    DLG["chat/dialogue + chat/acts + dialogue_acts.yaml"]
    FRM["reasoning/frame: ReasoningFrame + trace"]
    PER["chat/persona build_prompt (persona-0.3.0)"]
    GW["llm/gateway + pii mask"]
    VAL["validator: hard rules + grounding check + guards"]
  end
  OR["Cloudflare Workers AI first, then OpenRouter free chain (live Cloudflare UNVERIFIED; OpenRouter free models gave 429/404 in 2026-12)"]
  MEM[("InMemoryRepository (development fallback only)")]
  PG[("Supabase Postgres + RLS via PostgresRepository: 11 tables incl. evidence_items, insight_corrections, analyses.reasoning_trace (live run UNVERIFIED)")]
  ONNX[("ml/export/en/model_quantized.onnx (gitignored)")]

  UI --> CHAT --> ORCH
  UI -.dev.-> MSW
  ORCH --> NORM --> LID --> SAFE --> EMO --> NUA --> REA --> RSN --> DLG --> FRM --> PER --> GW --> VAL
  EMO --> ONNX
  GW --> OR
  OTHER --> PG
  CHAT --> PG
  INS --> PG
  REA -.reads stored evidence.-> PG
  OTHER -.dev only.-> MEM
```

---

## D2. Chat request sequence (IMPLEMENTED)

```mermaid
sequenceDiagram
  participant U as User (ChatScreen)
  participant A as POST /v1/chat
  participant DB as Postgres (RLS)
  participant O as respond()
  participant S as Safety
  participant E as Emotion classifier
  participant R as Reasoning S2 to S5
  participant D as Dialogue act table
  participant L as LLM gateway
  participant V as Validator + grounding + guards
  U->>A: message + last 10 turns (role, text, act)
  A->>A: validate sizes, coerce untrusted values, split_history
  A->>DB: load stored evidence (90 days, 2000 rows), corrections, mood points
  DB-->>A: stored history (if loading fails: answer without insights)
  A->>O: respond(message, recent_turns, recent_acts, evidence_history, rejected_keys, mood_points)
  O->>O: normalize(text), identify(text)
  O->>S: check_crisis(normalized)
  alt crisis (needs human lexicon, inactive today)
    S-->>O: is_crisis
    O-->>U: fixed response + helplines (LLM never called, no evidence item, no frame)
  else no crisis
    O->>E: predict(raw text, language)
    E-->>O: calibrated 5-core distribution (EN) or ModelNotAvailable (RU)
    O->>R: build evidence item, recurrence insights, mood trend, concern ranking (policy gates)
    R-->>O: insights, trend label, concern ambiguity
    O->>R: decide(emotion, confidence, pattern, concern, trend)  [clarify if below 0.55 or concern ambiguous]
    O->>D: choose act (discuss / guidance / summarize / challenge / reflect / ask one)
    O->>O: build ReasoningFrame (a question-forbidding act drops the pattern question)
    O->>L: prompt (rules + act guide + frame + untrusted turns)
    alt provider ok
      L-->>O: draft
      O->>V: validate (diagnosis, medication, cause, grounding against the frame)
      V-->>O: ok, or hard violation -> template
      O->>O: grounding failure, repetition or uninvited mood question? regenerate once, else neutral template
    else provider error (today: 429/404)
      L-->>O: error -> template
    end
    O-->>A: ChatResult (+ provenance, frame, reasoning trace, evidence item)
    A->>DB: store messages, analysis with reasoning_trace, evidence item
    A-->>U: reply, strategy, emotion, confidence, dialogue_act, nuances, insights
  end
```

---

## D3. Crisis path (mechanism IMPLEMENTED, content PLANNED)

```mermaid
flowchart TD
  M["User message"] --> N["normalize()"]
  N --> C{"check_crisis: phrase in lexicon?"}
  C -- "no (always today: lexicon file missing)" --> P["normal pipeline"]
  C -- yes --> F["build_fixed_response(prefix + active crisis_resources rows); the reply also carries a structured crisis object (end to end in D10)"]
  F --> R["Reply returned; LLM never called"]
  X["backend/app/safety cannot import backend/app/llm (AST tests; a second AST scan also covers app/validator and app/reasoning)"] -.enforces.- C
  H["Human-authored: lexicon JSON + crisis_resources rows (PLANNED)"] -.feeds.- C
```

---

## D4. English emotion inference (IMPLEMENTED)

```mermaid
flowchart LR
  T["Raw user text"] --> TK["tokenizers: byte-level BPE, truncate 128"]
  TK --> M["ONNX Runtime CPU: RoBERTa-base int8 (one shared session)"]
  M --> Z["28 logits"]
  Z --> SG["sigmoid per label (multi-label)"]
  SG --> AG["max over Ekman group -> 5 core scores (disgust/surprise dropped)"]
  AG --> LO["clip + log-odds"]
  LO --> TS["softmax(l / T), T = 1.706 (fit on validation)"]
  TS --> OUT["label, confidence, 5-core distribution"]
  SG --> FL["top fine labels (display only)"]
```

---

## D5. Data model (IMPLEMENTED in SQL and used by the app through PostgresRepository; live Supabase run UNVERIFIED)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "id"
  AUTH_USERS ||--o{ CONSENTS : owns
  AUTH_USERS ||--o{ CONVERSATIONS : owns
  CONVERSATIONS ||--o{ MESSAGES : contains
  AUTH_USERS ||--o{ MESSAGES : owns
  MESSAGES ||--o{ ANALYSES : "analysed by"
  AUTH_USERS ||--o{ ANALYSES : owns
  AUTH_USERS ||--o{ MOOD_LOGS : owns
  AUTH_USERS ||--o{ MEMORY_ITEMS : owns
  AUTH_USERS ||--o{ AUDIT_LOG : owns
  AUTH_USERS ||--o{ EVIDENCE_ITEMS : owns
  MESSAGES ||--o| EVIDENCE_ITEMS : "evidence of"
  AUTH_USERS ||--o{ INSIGHT_CORRECTIONS : owns
  EVIDENCE_ITEMS {
    date day
    text language
    text_array topics
    jsonb emotion_probs
    text topic_cues_version
    text model_version
  }
  INSIGHT_CORRECTIONS {
    text insight_key
    text status
  }
  CRISIS_RESOURCES {
    uuid id
    text name
    text phone
    text url
    text language
    bool is_active
  }
  ANALYSES {
    text emotion_label
    float confidence
    text strategy
    text model_version
    text threshold_version
    jsonb reasoning_trace
  }
```
RLS on all 11 tables: the 9 from `20250101000000_init_schema.sql` plus `evidence_items` and `insight_corrections` from `20270101000000_phase_c_reasoning.sql` (`auth.uid() = user_id`, four policies each). Cascade delete from `auth.users`; `evidence_items` also cascades from `messages`, is unique per message, and holds topics and probabilities only, never message text (`topics` is a `text[]` column, shown as `text_array`); `insight_corrections` is unique per user and key and its status can only be `rejected`; `analyses.reasoning_trace` is a nullable jsonb column; `crisis_resources` has no user link and is read-only for authenticated users.

---

## D6. Target architecture (S2 to S5, the frame, the grounding check and the trace are IMPLEMENTED; the rest is PLANNED)

```mermaid
flowchart LR
  B["Browser"] -->|"HTTPS + Supabase JWT"| API["FastAPI"]
  API --> AUTH["verify JWT, consent gate, rate limit (IMPLEMENTED)"]
  AUTH --> ORCH["Orchestrator (IMPLEMENTED)"]
  ORCH --> SAFE["Safety S0: lexicon + cost-based threshold + rolling window (mechanism IMPLEMENTED, content PLANNED)"]
  ORCH --> PERC["Perception S1: language ID (measured) + EN/RU ONNX, per-language T (EN IMPLEMENTED, RU PLANNED)"]
  PERC --> EV["Evidence S2: topics + emotion distribution -> evidence_items (IMPLEMENTED)"]
  EV --> PATT["Patterns S3: Beta-Binomial recurrence, Mann-Kendall trend (IMPLEMENTED, synthetic tests only)"]
  PATT --> CONC["Concern S4: Dirichlet over reviewed ontology + alternatives (IMPLEMENTED, content PENDING HUMAN REVIEW)"]
  CONC --> STRAT["Strategy S5: YAML table -> ReasoningFrame (IMPLEMENTED)"]
  STRAT --> RAG["optional RAG: pgvector, reviewed content only (PLANNED)"]
  STRAT --> GEN["S6: LLM gateway (frame IMPLEMENTED, confirmed memory PLANNED, live LLM UNVERIFIED)"]
  GEN --> CHECK["S7: validator EN+RU + grounding check (grounding and EN rules IMPLEMENTED, RU patterns empty)"]
  CHECK --> STORE[("Supabase: messages, analyses.reasoning_trace (IMPLEMENTED), memory tiers (PLANNED)")]
  API --> STORE
```

---

## D7. Deployment target (PLANNED; provider not chosen)

```mermaid
flowchart LR
  USER["User browser"] --> FE["Static frontend host (Vite build)"]
  FE -->|HTTPS| BE["Docker: FastAPI + ONNX Runtime (CPU)"]
  BE --> SB[("Supabase: Postgres + Auth + RLS")]
  BE --> LLM["Cloudflare Workers AI, then OpenRouter (masked text; OpenRouter data_collection: deny)"]
  CI["GitHub Actions: ruff, pytest, vitest, audits, gitleaks"] --> BE
  MODELS["fetch_models.py at build time (models not in git)"] --> BE
```
Hosting provider, free-tier limits and the Roman Urdu model size are UNVERIFIED.

---

## D8. Reasoning stages S2 to S5, the frame, the grounding check and the insights API (IMPLEMENTED; content PENDING HUMAN REVIEW; synthetic tests only)

```mermaid
flowchart TB
  MSG["User message (a crisis message creates no evidence)"]
  S2["S2 evidence: topic keys, calibrated 5-label distribution, UTC day (never the text)"]
  EI[("evidence_items (RLS): written by the route after each non-crisis reply, read on the next request")]
  COR[("insight_corrections (RLS): rejected keys")]
  MOOD[("mood_logs (RLS)")]
  CFG["Versioned config: pattern_policy.yaml (placeholders), pattern_topics.yaml, concerns.yaml, alternatives.yaml (PENDING HUMAN REVIEW)"]
  S3["S3 recurrence: Beta-Binomial per topic and difficult emotion, counted per message, two priors, spread gates, threshold 1 - (1 - pi_0) / m"]
  TR["S3 trend: Mann-Kendall + Sen slope, label only with 7 or more daily values and p below 0.05"]
  S4["S4 concerns: Dirichlet(1 + N) over 7 non-clinical concerns, ambiguity flag"]
  S5["S5 decision table (reasoning-rules-0.2.0): clarify, reflect or support"]
  FR["ReasoningFrame: the only psychology the LLM sees (observation, unconfirmed feelings, one pattern question, alternatives, allowed claims)"]
  GEN["Prompt + LLM gateway (PII masked)"]
  VAL["Validator: hard rules (DOTALL) + grounding check (ungrounded_claim, missing_question, missing_alternative)"]
  TPL["Language-matched template"]
  OUT["Reply to the user"]
  TRACE[("analyses.reasoning_trace: rule id, Pi for both priors, posterior, trend, evidence ids, versions (no text)")]
  API["GET /v1/insights: each insight with the user's own words (day and snippet)"]
  USER["User sees the evidence and can say that is not right"]

  MSG --> S2
  S2 --> S3
  EI --> S3
  COR -->|"a rejected key is never offered"| S3
  CFG -.-> S3
  MOOD --> TR
  EI --> S4
  CFG -.-> S4
  S3 --> S5
  TR --> S5
  S4 --> S5
  S5 --> FR
  FR --> GEN
  GEN --> VAL
  VAL -->|"grounding or repetition failure: one regeneration"| GEN
  VAL -->|"hard violation or second failure"| TPL
  VAL --> OUT
  OUT --> TRACE
  EI --> API
  COR --> API
  API --> USER
  USER -->|"POST correction (idempotent, no reason)"| COR
```
D8 simplifies. The evidence item of the current message is built in S2 and used in S3 and S4 together with the stored evidence, and the route stores it after the reply. A pattern question is offered only for the strategies reflect and support and only when the dialogue act allows a question. Recurrence, concerns and the insights list are computed on every request from stored evidence and never cached, so a correction takes effect at once. A crisis turn builds no frame and calls no LLM. Roman Urdu messages have no emotion distribution while the Roman Urdu model is missing, so they feed S2 topics but no S3 or S4 count yet.

---
## D9. Frontend "Sukoon" (IMPLEMENTED; no live-backend run by a person, UNVERIFIED)
```mermaid
flowchart TD
  MAIN["main.tsx: query client, AuthProvider, ThemeProvider, MotionProvider, mock start (production: none)"] --> SHELL
  subgraph SHELL["shell/: skip link, Help now link on every screen, bottom bar (phone) or rail (desktop), route focus"]
    GATE{"Gate"}
    GATE -- "signed out" --> LOGIN["Login"]
    GATE -- "consent needed" --> CONSENT["Consent (layered, equal-weight choices)"]
    GATE -- "declined" --> DECL["Declined view"]
    GATE -- "ok" --> ROUTES
    ROUTES["Routes: /talk, /check-in, /patterns, /trends, /memory, /settings (lazy, one focused h1 each)"]
    HELP["/help: outside the gate, works signed out"]
  end
  ROUTES --> SESS["Chat session: turns and draft in memory only; cleared on sign-out and deletion"]
  ROUTES --> HOOKS["TanStack Query hooks (api/hooks.ts)"]
  HELP --> HOOKS
  SESS --> API
  HOOKS --> API["api/client.ts: Bearer token, 401 signs out, 403 consent_required returns to Consent"]
  API --> REAL["Backend /v1/*"]
  API -.dev mode, blank VITE_SUPABASE_*.-> DEV["MSW dev handlers: only /sample-insight and /sample-crisis chat triggers"]
  API -.sample mode, vite --mode screenshot.-> SAMPLE["MSW sample handlers: scenes insight, crisis, empty, trend; text marked SAMPLE or PLACEHOLDER"]
  CONTRACT["OpenAPI snapshot (api/contract/) checked against backend by test_api_contract_snapshot.py and against the mocks by contract.test.ts"] -.keeps honest.- SAMPLE
  CHECK["check-dist.mjs: production dist has no mock worker; check-budget.mjs: bundle budget"] -.guards.- MAIN
```
D9 lists only the gate states confirmed in the tests read for this update (`shell/shell.test.tsx`, `auth/auth.test.tsx`, `consent/ConsentScreen.test.tsx`); the traceability report mentions eight gate states in total, and the others are not drawn (UNVERIFIED). The screenshot harness (`frontend/scripts/screenshots.mjs`) builds with `vite build --mode screenshot`, serves with `vite preview` and captures 88 pages. Sources: `docs/decisions/0007-frontend-experience.md`, `docs/eval_reports/frontend_traceability.md`, `docs/frontend_manual_check.md`.

---
## D10. Crisis path end to end (delivery IMPLEMENTED; lexicon and helpline rows are human content, absent)
```mermaid
flowchart TD
  U["User sends a message in Talk"] --> CH["POST /v1/chat (JWT, consent, rate limit)"]
  CH --> SAFE{"safety check on normalised text"}
  SAFE -- "no match" --> NORMAL["normal pipeline; reply.crisis = null"]
  SAFE -- "match (needs the human-written lexicon)" --> LOAD["load active rows of crisis_resources (empty list if the load fails)"]
  LOAD --> FIX["fixed pre-written text; LLM is never called"]
  FIX --> PAY["reply with message, reply and structured crisis payload (resources)"]
  PAY --> CR["frontend CrisisReply: shows only crisis.message and one card per real resource; tel: link only if digits exist; never an insight card or a Why panel"]
  HN["Help now (every screen, before login and consent)"] --> PUB["GET /v1/crisis-resources: no login, no consent, 10 per minute per IP, Cache-Control max-age=300"]
  PUB --> TBL[("crisis_resources, filled by people; no migration inserts a row")]
  LOAD --> TBL
  PUB --> CACHE["frontend keeps a cached copy and keeps it if a refresh fails"]
  CACHE --> HELP["Help page shows the rows as given, or an empty state (a developer notice in dev mode)"]
```
Not built: the frontend crisis loader with a 60-second cache, a stale fallback and a 503 answer (requirements 12.5 to 12.8 in `docs/eval_reports/frontend_traceability.md`). Tests: `backend/tests/test_chat_crisis_payload.py`, `test_crisis_route.py`, `test_safety_no_llm_import.py`, `test_no_invented_contacts.py`, `frontend/src/chat/CrisisReply.test.tsx`, `help/HelpScreen.test.tsx`, `help/noInventedContacts.test.ts`.
