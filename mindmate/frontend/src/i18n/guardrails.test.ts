import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import en from "./locales/en.json";
import roman_ur from "./locales/roman_ur.json";
import { flattenLeaves, type Tree } from "./flatten";

// Vitest runs from the frontend folder.
function readTerms(path: string): string[] {
  return readFileSync(resolve(process.cwd(), path), "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim().toLowerCase())
    .filter((l) => l && !l.startsWith("#"));
}

const TERMS = [
  ...readTerms("../backend/tests/fixtures/condition_denylist.txt"),
  ...readTerms("src/i18n/denylist.roman_ur.txt"),
];
const DENY = TERMS.map((t) => new RegExp(`(?<![\\p{L}\\p{N}_])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "iu"));

const NEGATION = /(?<![\p{L}\p{N}_])(never|not|doesn't|don't|nahi|kabhi)(?![\p{L}\p{N}_])/iu;
const PHONE_LIKE = /\d(?:[\s\-().]?\d){6,}/;
const URL_LIKE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|org|net|pk|edu|io|app)\b/i;

const LOCALES: Record<string, Record<string, string>> = {
  en: flattenLeaves(en as Tree),
  roman_ur: flattenLeaves(roman_ur as Tree),
};

const isRules = (key: string) => key.split(".").includes("rules");

describe("copy guardrails", () => {
  it("loads both denylists", () => {
    expect(TERMS).toContain("diagnosis");
    expect(TERMS).toContain("bimari");
    expect(TERMS.length).toBeGreaterThan(10);
  });

  for (const [lang, strings] of Object.entries(LOCALES)) {
    describe(lang, () => {
      it("has no condition or treatment words outside rules keys", () => {
        const hits = Object.entries(strings)
          .filter(([k]) => !isRules(k))
          .flatMap(([k, v]) => DENY.filter((re) => re.test(v)).map((re) => `${k}: ${re.source}`));
        expect(hits).toEqual([]);
      });

      it("has a negation in every rules key", () => {
        const bad = Object.entries(strings)
          .filter(([k, v]) => isRules(k) && !NEGATION.test(v))
          .map(([k]) => k);
        expect(bad).toEqual([]);
      });

      it("has no % sign, phone-like digit run or URL", () => {
        const bad = Object.entries(strings)
          .filter(([, v]) => v.includes("%") || PHONE_LIKE.test(v) || URL_LIKE.test(v))
          .map(([k]) => k);
        expect(bad).toEqual([]);
      });
    });
  }
});
