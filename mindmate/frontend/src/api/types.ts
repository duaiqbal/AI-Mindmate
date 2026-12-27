export type ChatRole = "user" | "assistant";
export type UiLanguage = "en" | "roman_ur";

export interface HistoryTurnOut {
  text: string;
  role: ChatRole;
  act?: string | null;
}
export interface ChatRequest {
  message: string;
  history: HistoryTurnOut[];
  dismissed_insights?: string[];
  conversation_id?: string | null;
}
export interface Insight {
  key: string;
  question: string;
  evidence: string[];
}
export interface ChatReply {
  reply: string;
  language: string;
  strategy: string;
  emotion: string | null;
  confidence: number;
  is_crisis: boolean;
  used_fallback: boolean;
  nuances: string[];
  insights: Insight[];
  dialogue_act: string | null;
  conversation_id?: string | null;
}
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
export interface MoodEntry {
  id: string;
  mood: number;
  note: string | null;
  created_at: string;
}
export interface MoodTrendPoint {
  day: string;
  average_mood: number;
  count: number;
}
export interface MoodTrends {
  window_days: number;
  points: MoodTrendPoint[];
}
export interface MemoryItem {
  id: string;
  content: string;
  created_at: string;
  updated_at: string;
}
export interface MemoryList {
  items: MemoryItem[];
}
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
}
export interface ConsentRecord {
  id: string;
  consent_type: string;
  granted_at: string;
  revoked_at: string | null;
}

export interface CrisisResource {
  id: string;
  name: string;
  phone: string | null;
  url: string | null;
  notes?: string | null;
}
export interface CrisisResources {
  resources: CrisisResource[];
}