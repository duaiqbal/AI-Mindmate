import type { ChatInsight, InsightDetail } from "../api/types";

export interface CardEvidence {
  /** YYYY-MM-DD (UTC calendar day), when known. */
  day?: string;
  snippet: string;
}

export interface CardData {
  key: string;
  question: string;
  /** Number of different days the topic came up; absent for chat insights. */
  days?: number;
  evidence: CardEvidence[];
  /** Present on Patterns insights only. */
  scores?: { primary: number; jeffreys: number };
}

/**
 * Normalises a Patterns insight or a chat insight into one card model.
 * Returns null when there is no question or no evidence text: an insight is
 * only offered together with the words it is based on.
 */
export function toCardData(insight: InsightDetail | ChatInsight): CardData | null {
  const question = insight.question?.trim() ? insight.question : "";
  if (!question) return null;

  const evidence: CardEvidence[] = [];
  for (const item of insight.evidence as Array<string | { day?: string; snippet: string }>) {
    if (typeof item === "string") {
      if (item.trim()) evidence.push({ snippet: item });
    } else if (item?.snippet?.trim()) {
      evidence.push({ day: item.day || undefined, snippet: item.snippet });
    }
  }
  if (evidence.length === 0) return null;

  const detail = insight as Partial<InsightDetail>;
  return {
    key: insight.key,
    question,
    days: typeof detail.n_topic_days === "number" ? detail.n_topic_days : undefined,
    evidence,
    scores: detail.pi ? { primary: detail.pi.primary, jeffreys: detail.pi.jeffreys } : undefined,
  };
}
