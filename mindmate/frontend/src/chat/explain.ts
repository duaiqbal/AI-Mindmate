import type { ChatReply } from "../api/types";

export interface ExplanationLine {
  key: string;
  params?: Record<string, string>;
}

const STRATEGIES = new Set(["reflect", "support", "clarify"]);
const ACTS = new Set([
  "discuss",
  "reflect",
  "summarize",
  "ask_one_question",
  "offer_guidance",
  "challenge_gently",
  "clarify",
]);
const FEELINGS = new Set(["joy", "sadness", "fear_anxiety", "anger", "neutral"]);

/**
 * The lines of "Why this reply?", as copy keys. Built only from `used_fallback`, `strategy`,
 * `dialogue_act` and `emotion`. It never reads `confidence` or `nuances`. Unknown values are skipped.
 */
export function explainReply(reply: ChatReply): ExplanationLine[] {
  if (reply.is_crisis) return [];
  const lines: ExplanationLine[] = [];
  if (reply.used_fallback) {
    lines.push({ key: "why.fallback" });
  } else {
    if (STRATEGIES.has(reply.strategy)) lines.push({ key: `why.strategy.${reply.strategy}` });
    if (reply.dialogue_act && ACTS.has(reply.dialogue_act)) {
      lines.push({ key: `why.act.${reply.dialogue_act}` });
    }
    if (
      (reply.strategy === "reflect" || reply.strategy === "support") &&
      reply.emotion &&
      FEELINGS.has(reply.emotion)
    ) {
      lines.push({ key: "why.feeling", params: { feelingKey: `why.feelings.${reply.emotion}` } });
    }
  }
  lines.push({ key: "why.rules.footer" });
  return lines;
}
