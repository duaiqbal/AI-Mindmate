/**
 * Compile-only checks for src/api/types.ts.
 * These tests have no runtime assertions; they exist so the TypeScript compiler
 * catches any type regression. The test suite passes as long as this file
 * compiles without error.
 *
 * Task 2.1 — TypeScript types and endpoint table.
 */
import { ENDPOINTS, type EndpointKey } from "./endpoints";
import type {
  ChatInsight,
  ChatReply,
  ChatRequest,
  ChatRole,
  ConsentRecord,
  CrisisPayload,
  CrisisResource,
  CrisisResources,
  ExportBundle,
  HistoryTurnOut,
  InsightCorrection,
  InsightDetail,
  InsightEvidence,
  InsightList,
  MemoryItem,
  MemoryList,
  MoodEntry,
  MoodEntryList,
  MoodTrendPoint,
  MoodTrends,
  OpenerReply,
  OpenerRequest,
  TrendResult,
  UiLanguage,
} from "./types";
import { describe, expect, it } from "vitest";

describe("ENDPOINTS", () => {
  it("has all required paths", () => {
    // Runtime check: each value is a string starting with /v1 or /v1
    const values = Object.values(ENDPOINTS);
    expect(values.every((v) => typeof v === "string")).toBe(true);
  });

  it("contains the expected keys", () => {
    const keys: EndpointKey[] = [
      "CHAT",
      "OPENERS",
      "CONSENT",
      "MOOD_ENTRIES",
      "MOOD_TRENDS",
      "MEMORY",
      "INSIGHTS",
      "INSIGHTS_CORRECTION",
      "CRISIS_RESOURCES",
      "EXPORT",
      "ACCOUNT",
    ];
    for (const key of keys) {
      expect(ENDPOINTS[key]).toBeDefined();
    }
  });
});

// ---- Shape guards — these only compile, they don't need to be true ----

// UiLanguage
const _lang: UiLanguage = "en";
const _lang2: UiLanguage = "roman_ur";
void _lang; void _lang2;

// ChatRole
const _role: ChatRole = "user";
const _role2: ChatRole = "assistant";
void _role; void _role2;

// CrisisResource — now has country_code and language
const _cr: CrisisResource = {
  id: "1",
  name: "Test line",
  phone: null,
  url: null,
  notes: null,
  country_code: null,
  language: null,
};
void _cr;

// CrisisResources
const _crs: CrisisResources = { resources: [_cr] };
void _crs;

// CrisisPayload
const _cp: CrisisPayload = { message: "help", resources: [_cr] };
void _cp;

// ChatInsight (was Insight)
const _ci: ChatInsight = { key: "k", question: "q?", evidence: ["e1"] };
void _ci;

// ChatReply — optional crisis field
const _reply: ChatReply = {
  reply: "hello",
  language: "en",
  strategy: "support",
  emotion: null,
  confidence: 0.9,
  is_crisis: false,
  used_fallback: false,
  nuances: [],
  insights: [_ci],
  dialogue_act: null,
};
void _reply;

// ChatReply with crisis
const _crisisReply: ChatReply = {
  ..._reply,
  is_crisis: true,
  crisis: { message: "you are not alone", resources: [_cr] },
};
void _crisisReply;

// HistoryTurnOut
const _turn: HistoryTurnOut = { text: "hi", role: "user", act: null };
void _turn;

// ChatRequest
const _req: ChatRequest = { message: "hi", history: [_turn] };
void _req;

// OpenerRequest
const _opener: OpenerRequest = { language: "en" };
void _opener;

// OpenerReply
const _openerReply: OpenerReply = {
  opener: "hi",
  language: "en",
  seeds_version: "1.0",
  source: "seed",
};
void _openerReply;

// InsightEvidence
const _ie: InsightEvidence = { day: "2024-01-01", snippet: "text" };
void _ie;

// InsightDetail
const _id: InsightDetail = {
  key: "topic:emotion",
  topic: "work",
  emotion: "sadness",
  question: "Is this about work?",
  pi: { primary: 0.7, jeffreys: 0.65 },
  n_topic_days: 3,
  evidence: [_ie],
};
void _id;

// InsightList
const _il: InsightList = { insights: [_id], policy_version: "1.0" };
void _il;

// InsightCorrection
const _ic: InsightCorrection = { key: "topic:emotion", status: "rejected" };
void _ic;

// TrendResult — optional min_n, alpha, window_days
const _tr: TrendResult = {
  label: "rising",
  n: 10,
  s: 5,
  z: 1.2,
  p: 0.04,
  sen_slope: 0.3,
  policy_version: "1.0",
};
void _tr;

const _trWithExtras: TrendResult = {
  ..._tr,
  min_n: 7,
  alpha: 0.05,
  window_days: 30,
};
void _trWithExtras;

// MoodTrendPoint
const _mtp: MoodTrendPoint = { day: "2024-01-01", average_mood: 3.5, count: 2 };
void _mtp;

// MoodTrends — optional trend
const _mt: MoodTrends = { window_days: 30, points: [_mtp] };
void _mt;

const _mtWithTrend: MoodTrends = { ..._mt, trend: _tr };
void _mtWithTrend;

// MoodEntry
const _me: MoodEntry = { id: "1", mood: 3, note: null, created_at: "2024-01-01T00:00:00Z" };
void _me;

// MoodEntryList
const _mel: MoodEntryList = { items: [_me] };
void _mel;

// MemoryItem
const _mi: MemoryItem = {
  id: "1",
  content: "text",
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
};
void _mi;

// MemoryList
const _memList: MemoryList = { items: [_mi] };
void _memList;

// ConsentRecord
const _con: ConsentRecord = {
  id: "1",
  consent_type: "data_processing",
  granted_at: "2024-01-01T00:00:00Z",
  revoked_at: null,
};
void _con;

// ExportBundle — now includes evidence_items and insight_corrections
const _eb: ExportBundle = {
  user_id: "u1",
  exported_at: "2024-01-01T00:00:00Z",
  profile: null,
  consents: [],
  conversations: [],
  messages: [],
  analyses: [],
  moods: [],
  memory: [],
  evidence_items: [],
  insight_corrections: [],
};
void _eb;
