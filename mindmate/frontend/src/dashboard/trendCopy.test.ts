import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { TrendResult } from "../api/types";
import { formatP, trendCopy, trendSentence } from "./trendCopy";

function trend(over: Partial<TrendResult>): TrendResult {
  return {
    label: "not_enough_evidence",
    n: 3,
    s: 0,
    z: 0,
    p: 1,
    sen_slope: 0,
    policy_version: "rules-v1",
    min_n: 7,
    alpha: 0.05,
    window_days: 30,
    ...over,
  };
}

const CASES: [string, TrendResult, string, string, string][] = [
  [
    "rising",
    trend({ label: "rising", n: 9 }),
    "rising",
    "Your check-ins show a gentle rise over your last 9 days with a check-in.",
    "Check-in wale pichhle 9 dinon mein aap ke check-ins halka sa upar jaate nazar aate hain.",
  ],
  [
    "falling",
    trend({ label: "falling", n: 8 }),
    "falling",
    "Your check-ins show a gentle dip over your last 8 days with a check-in.",
    "Check-in wale pichhle 8 dinon mein aap ke check-ins halka sa neeche jaate nazar aate hain.",
  ],
  [
    "not enough days",
    trend({ n: 3, min_n: 7 }),
    "notEnough",
    "A trend needs check-ins on at least 7 days within 30 days. So far: 3.",
    "Trend dekhne ke liye 30 din ke andar kam az kam 7 dinon par check-in chahiye. Abhi tak: 3.",
  ],
  [
    "enough days, no direction",
    trend({ n: 10, min_n: 7 }),
    "flat",
    "Your last 10 days of check-ins don't show a clear move up or down.",
    "Check-in wale pichhle 10 dinon mein koi wazeh upar ya neeche ka rukh nazar nahi aata.",
  ],
  [
    "min_n null",
    trend({ n: 4, min_n: null }),
    "notEnoughNoMin",
    "There aren't enough check-ins yet to see a trend. So far: 4.",
    "Trend dekhne ke liye abhi check-ins kaafi nahi. Abhi tak: 4.",
  ],
  [
    "unavailable wins over label",
    trend({ label: "rising", policy_version: "unavailable", min_n: null }),
    "unavailable",
    "The trend can't be worked out right now.",
    "Abhi trend nahi nikala ja sakta.",
  ],
];

describe("trendCopy", () => {
  it.each(CASES)("%s", (_name, t, key, en, ur) => {
    expect(trendCopy(t)?.key).toBe(key);
    expect(trendSentence(t, "en")).toBe(en);
    expect(trendSentence(t, "roman_ur")).toBe(ur);
  });

  it("returns null without a trend", () => {
    expect(trendCopy(null)).toBeNull();
    expect(trendSentence(undefined, "en")).toBeNull();
  });

  it("falls back to 30 days when window_days is null", () => {
    expect(trendCopy(trend({ window_days: null }))?.params.days).toBe(30);
  });

  it("formats p", () => {
    expect(formatP(0.0004)).toBe("<0.001");
    expect(formatP(0.0421)).toBe("0.042");
  });

  it("uses no condition or verdict words in any sentence", () => {
    const path = resolve(process.cwd(), "../backend/tests/fixtures/condition_denylist.txt");
    const terms = readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim().toLowerCase())
      .filter((l) => l && !l.startsWith("#"));
    for (const [, t] of CASES) {
      for (const lng of ["en", "roman_ur"]) {
        const text = (trendSentence(t, lng) ?? "").toLowerCase();
        for (const term of terms) expect(text).not.toMatch(new RegExp(`\\b${term}\\b`));
        expect(text).not.toMatch(/\byou are (improving|getting better|getting worse)\b/);
      }
    }
  });
});
