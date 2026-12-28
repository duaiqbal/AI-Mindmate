# MindMate AI: Architecture Diagrams

Companion to `MindMate_AI_Master_Technical_Documentation.md` (section 4). Diagrams D1-D5 show the **current implementation** (commit `586d318`). Diagrams D6-D7 show the **planned target** and are labelled PLANNED. All diagrams are Mermaid and render on GitHub.

---

## D1. Current architecture (IMPLEMENTED)

```mermaid
flowchart LR
  subgraph Browser["Frontend: React 19 + Vite + TS"]
    UI["Screens: Consent, Chat, Mood, Dashboard, Memory, Settings"]
    MSW["MSW mocks (dev): all routes except /v1/chat and /v1/chat/opener"]
  end
  subgraph API["FastAPI (backend/app/main.py)"]
    CHAT["/v1/chat (JWT, consent gate, rate limit), /v1/chat/opener (no auth)"]
    OTHER["/v1/mood, /memory, /consent, /export, /account (JWT)"]
    ORCH["chat/orchestrator.py respond()"]
  end
  subgraph Pipeline["In-process modules"]
    NORM["language/normalizer"]
    LID["language/identifier"]
    SAFE["safety/detector (lexicon file missing)"]
    EMO["emotion/classifier: EN int8 ONNX (RU unavailable)"]
    NUA["emotion/nuance"]
    RSN["reasoning/engine + reasoning_rules.yaml"]
    PAT["longitudinal/patterns"]
    DLG["chat/dialogue + chat/acts + dialogue_acts.yaml"]
    PER["chat/persona build_prompt"]
    GW["llm/gateway + pii mask"]
    VAL["validator/output_validator + guards"]
  end
  OR["Cloudflare Workers AI first, then OpenRouter free chain (live Cloudflare UNVERIFIED; OpenRouter free models gave 429/404 in 2026-12)"]
  MEM[("InMemoryRepository (development fallback only)")]
  PG[("Supabase Postgres + RLS via PostgresRepository (live run UNVERIFIED)")]
  ONNX[("ml/export/en/model_quantized.onnx (gitignored)")]

  UI --> CHAT --> ORCH
  UI -.dev.-> MSW
  ORCH --> NORM --> LID --> SAFE --> EMO --> NUA --> RSN --> PAT --> DLG --> PER --> GW --> VAL
  EMO --> ONNX
  GW --> OR
  OTHER --> PG
  CHAT --> PG
  OTHER -.dev only.-> MEM
```

---

## D2. Chat request sequence (IMPLEMENTED)

```mermaid
sequenceDiagram
  participant U as User (ChatScreen)
  participant A as POST /v1/chat
  participant O as respond()
  participant S as Safety
  participant E as Emotion classifier
  participant R as Strategy table
  participant D as Dialogue act table
  participant L as LLM gateway
  participant V as Validator + guards
  U->>A: message + last 10 turns (role, text, act)
  A->>A: validate sizes, coerce untrusted values, split_history
  A->>O: respond(message, history, recent_turns, recent_acts)
  O->>O: normalize(text); identify(text)
  O->>S: check_crisis(normalized)
  alt crisis (needs human lexicon; inactive today)
    S-->>O: is_crisis
    O-->>U: fixed response + helplines (LLM never called)
  else no crisis
    O->>E: predict(raw text, language)
    E-->>O: calibrated 5-core distribution (EN) or ModelNotAvailable (RU)
    O->>R: decide(emotion, confidence)  [clarify if < 0.55]
    O->>D: choose act (discuss / guidance / summarize / challenge / reflect / ask one)
    O->>L: prompt (rules + act guide + untrusted turns)
    alt provider ok
      L-->>O: draft
      O->>V: validate (diagnosis, medication, cause)
      V-->>O: ok, or safe template
      O->>O: repetitive or uninvited mood question? regenerate once, else neutral template
    else provider error (today: 429/404)
      L-->>O: error -> template
    end
    O-->>A: ChatResult (+ provenance, stored in analyses)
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
  C -- yes --> F["build_fixed_response(prefix + crisis_resources)"]
  F --> R["Reply returned; LLM never called"]
  X["backend/app/safety cannot import backend/app/llm (AST test)"] -.enforces.- C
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

## D5. Data model (designed in SQL; not yet used by the app)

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
  }
```
RLS on all 9 tables (`auth.uid() = user_id`); cascade delete from `auth.users`; `crisis_resources` has no user link and is read-only for authenticated users.

---

## D6. Target architecture (PLANNED)

```mermaid
flowchart LR
  B["Browser"] -->|"HTTPS + Supabase JWT"| API["FastAPI"]
  API --> AUTH["verify JWT; consent gate; rate limit"]
  AUTH --> ORCH["Orchestrator"]
  ORCH --> SAFE["Safety S0: lexicon + cost-based threshold + rolling window"]
  ORCH --> PERC["Perception S1: language ID (measured) + EN/RU ONNX, per-language T"]
  PERC --> EV["Evidence S2: topics + emotion distribution -> evidence_items"]
  EV --> PATT["Patterns S3: Beta-Binomial recurrence, Mann-Kendall trend"]
  PATT --> CONC["Concern S4: Dirichlet over reviewed ontology + alternatives"]
  CONC --> STRAT["Strategy S5: YAML table -> ReasoningFrame"]
  STRAT --> RAG["optional RAG: pgvector, reviewed content only"]
  STRAT --> GEN["S6: LLM gateway (frame + confirmed memory)"]
  GEN --> CHECK["S7: validator EN+RU + grounding check"]
  CHECK --> STORE[("Supabase: messages, analyses.reasoning_trace, memory tiers")]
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