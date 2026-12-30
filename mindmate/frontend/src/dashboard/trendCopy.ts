import i18n from "../i18n";
import type { TrendResult } from "../api/types";

export type TrendKey = "rising" | "falling" | "flat" | "notEnough" | "notEnoughNoMin" | "unavailable";

/** Fallback window length for older backends that do not send `window_days`. */
const DISPLAY_WINDOW_DAYS = 30;

/** Which sentence applies, and its numbers. Every number comes from the API result. */
export function trendCopy(
  trend: TrendResult | null | undefined,
): { key: TrendKey; params: Record<string, number> } | null {
  if (!trend) return null;
  const days = trend.window_days ?? DISPLAY_WINDOW_DAYS;
  if (trend.policy_version === "unavailable") return { key: "unavailable", params: {} };
  if (trend.label === "rising") return { key: "rising", params: { n: trend.n } };
  if (trend.label === "falling") return { key: "falling", params: { n: trend.n } };
  if (trend.min_n == null) return { key: "notEnoughNoMin", params: { n: trend.n } };
  return trend.n < trend.min_n
    ? { key: "notEnough", params: { n: trend.n, min: trend.min_n, days } }
    : { key: "flat", params: { n: trend.n } };
}

export const formatP = (p: number): string => (p < 0.001 ? "<0.001" : p.toFixed(3));

/** The hedged sentence in the given language (`en` or `roman_ur`), or null without a trend. */
export function trendSentence(trend: TrendResult | null | undefined, lng: string): string | null {
  const copy = trendCopy(trend);
  if (!copy) return null;
  return i18n.getFixedT(lng)(`trends.${copy.key}`, copy.params);
}
