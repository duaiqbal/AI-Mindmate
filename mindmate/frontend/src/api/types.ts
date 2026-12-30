/**
 * Frontend API types aligned to backend schemas.py.
 * Canonical source: mindmate/backend/app/api/schemas.py
 * Design reference: .kiro/specs/frontend-experience/design.md "Data models / Frontend types"
 */

export type ChatRole = "user" | "assistant";
export type UiLanguage = "en" | "roman_ur";

// ---- Crisis resources ----

/** One active row of crisis_resources, exactly as entered by people (CrisisResourceOut). */
export interface CrisisResource {
  id: string;
  name: string;
  phone: string | null;
  url: string | null;
  notes: string | null;
  country_code: string | null;
  language: string | null;
}

export interface CrisisResources {
  resources: CrisisResource[];
}

/** Structured crisis reply: the fixed message and the resources (CrisisOut). */
export interface CrisisPayload {
  message: string;
  resources: CrisisResource[];
}

// ---- Chat ----

/** A past turn sent back by the client in the history array. */
export interface HistoryTurnOut {
  text: string;
  role: ChatRole;
  act?: string | null;
}

/** Inline insight attached to a chat reply (InsightOut / renamed ChatInsight). */
export interface ChatInsight {
  key: string;
  question: string;
  evidence: string[];
}

export interface ChatRequest {
  message: string;
  history: HistoryTurnOut[];
  dismissed_insights?: string[];
  conversation_id?: string | null;
}

/** Response body from POST /v1/chat (ChatResponse). */
export interface ChatReply {
  reply: string;
  language: string;
  strategy: string;
  emotion: string | null;
  confidence: number;
  is_crisis: boolean;
  used_fallback: boolean;
  nuances: string[];
  insights: ChatInsight[];
  dialogue_act: string | null;
  conversation_id?: string | null;
  /** Set only when is_crisis is true; optional for older backend compatibility. */
  crisis?: CrisisPayload | null;
}

// ---- Opener ----

export interface OpenerRequest {
  language: UiLanguage;
  recent_topics?: string[];
  seed_index?: number;
}

export interface OpenerReply {
  opener: string | null;
  language: string;
  seeds_version: string;
  source: "seed" | "none";
}

// ---- Insights (Patterns screen) ----

/** One evidence item for an insight (InsightEvidenceOut). */
export interface InsightEvidence {
  day: string;    // YYYY-MM-DD UTC calendar day
  snippet: string;
}

/** Full insight detail from GET /v1/insights (InsightDetailOut). */
export interface InsightDetail {
  key: string;
  topic: string;
  emotion: string;
  question: string;
  pi: { primary: number; jeffreys: number };
  n_topic_days: number;
  evidence: InsightEvidence[];
}

export interface InsightList {
  insights: InsightDetail[];
  policy_version: string;
}

/** Response body from POST /v1/insights/:key/correction (InsightCorrectionResponse). */
export interface InsightCorrection {
  key: string;
  status: "rejected";
}

// ---- Mood ----

export interface MoodEntry {
  id: string;
  mood: number;
  note: string | null;
  created_at: string;
}

/** List returned by GET /v1/mood/entries (MoodEntryList). */
export interface MoodEntryList {
  items: MoodEntry[];
}

export interface MoodTrendPoint {
  day: string;
  average_mood: number;
  count: number;
}

/** Mann-Kendall result attached to MoodTrends (TrendResultOut). */
export interface TrendResult {
  label: "rising" | "falling" | "not_enough_evidence";
  n: number;
  s: number;
  z: number;
  p: number;
  sen_slope: number;
  policy_version: string;
  /** Policy mk_min_n; null when the policy is unavailable. */
  min_n?: number | null;
  /** Policy mk_alpha; null when the policy is unavailable. */
  alpha?: number | null;
  /** Policy mk_window_days; null when the policy is unavailable. */
  window_days?: number | null;
}

export interface MoodTrends {
  window_days: number;
  points: MoodTrendPoint[];
  /** Computed over the policy's own window; null when not enough data or policy unavailable. */
  trend?: TrendResult | null;
}

// ---- Memory ----

export interface MemoryItem {
  id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface MemoryList {
  items: MemoryItem[];
}

// ---- Consent ----

export interface ConsentRecord {
  id: string;
  consent_type: string;
  granted_at: string;
  revoked_at: string | null;
}

// ---- Export / data rights ----

/** Full export bundle from GET /v1/export (all keys). */
export interface ExportBundle {
  user_id: string;
  exported_at: string;
  profile: unknown;
  consents: unknown[];
  conversations: unknown[];
  messages: unknown[];
  analyses: unknown[];
  moods: unknown[];
  memory: unknown[];
  /** Evidence items; shape refined in a later task. */
  evidence_items: unknown[];
  /** Insight corrections; shape refined in a later task. */
  insight_corrections: unknown[];
}
