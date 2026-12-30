import type {
  ChatReply,
  CrisisPayload,
  CrisisResource,
  InsightDetail,
  TrendResult,
} from "../api/types";

/*
  SAMPLE data shared by the mock handler sets. Every free-text string starts with
  SAMPLE (or PLACEHOLDER for crisis resources). No real phone numbers or URLs.
*/

export const SAMPLE_POLICY_VERSION = "SAMPLE-policy";

export const SAMPLE_INSIGHTS = [
  {
    key: "sample_work:sadness",
    topic: "sample_work",
    emotion: "sadness",
    question: "SAMPLE: Does this topic tend to come up on heavier days for you?",
    pi: { primary: 0.5, jeffreys: 0.5 },
    n_topic_days: 4,
    evidence: [
      { day: "2025-01-02", snippet: "SAMPLE snippet one" },
      { day: "2025-01-04", snippet: "SAMPLE snippet two" },
    ],
  },
  {
    key: "sample_sleep:fear_anxiety",
    topic: "sample_sleep",
    emotion: "fear_anxiety",
    question: "SAMPLE: Have you noticed this topic showing up with a worried feeling?",
    pi: { primary: 0.4, jeffreys: 0.4 },
    n_topic_days: 3,
    evidence: [{ day: "2025-01-03", snippet: "SAMPLE snippet three" }],
  },
] satisfies InsightDetail[];

export const PLACEHOLDER_RESOURCE = {
  id: "PLACEHOLDER-1",
  name: "PLACEHOLDER: helpline name from crisis_resources",
  phone: null,
  url: null,
  notes: "PLACEHOLDER: filled from the crisis_resources table by people",
  country_code: null,
  language: null,
} satisfies CrisisResource;

export const SAMPLE_CRISIS: CrisisPayload = {
  message: "SAMPLE fixed message (the real text comes from the backend)",
  resources: [PLACEHOLDER_RESOURCE],
};

export const NOT_ENOUGH_TREND = {
  label: "not_enough_evidence",
  n: 0,
  s: 0,
  z: 0,
  p: 1,
  sen_slope: 0,
  policy_version: SAMPLE_POLICY_VERSION,
  min_n: 7,
  alpha: 0.05,
  window_days: 14,
} satisfies TrendResult;

/** SAMPLE: nine consecutive days ending at `end`, moods rising from 2 to 4. */
export function sampleRisingTrends(windowDays: number, end: Date = new Date()) {
  const moods = [2, 2.5, 2, 3, 3, 3.5, 3, 4, 4];
  const points = moods.map((average_mood, i) => {
    const d = new Date(end);
    d.setDate(d.getDate() - (moods.length - 1 - i));
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { day, average_mood, count: 1 };
  });
  return {
    window_days: windowDays,
    points,
    trend: {
      label: "rising",
      n: points.length,
      s: 28,
      z: 2.6,
      p: 0.009,
      sen_slope: 0.25,
      policy_version: SAMPLE_POLICY_VERSION,
      min_n: 7,
      alpha: 0.05,
      window_days: 14,
    } satisfies TrendResult,
  };
}

function baseReply(): ChatReply {
  return {
    reply: "SAMPLE reply",
    language: "en",
    strategy: "reflect",
    emotion: "neutral",
    confidence: 0.5,
    is_crisis: false,
    used_fallback: false,
    nuances: [],
    insights: [],
    dialogue_act: null,
    crisis: null,
  };
}

export function sampleInsightReply(): ChatReply {
  const first = SAMPLE_INSIGHTS[0];
  return {
    ...baseReply(),
    reply: "SAMPLE reply with one insight",
    insights: [
      {
        key: first.key,
        question: first.question,
        evidence: first.evidence.map((e) => e.snippet),
      },
    ],
  };
}

export function sampleCrisisReply(): ChatReply {
  return {
    ...baseReply(),
    reply: SAMPLE_CRISIS.message,
    strategy: "crisis",
    emotion: null,
    confidence: 1,
    is_crisis: true,
    crisis: SAMPLE_CRISIS,
  };
}

export function sampleNeutralReply(): ChatReply {
  return baseReply();
}
