import { describe, expect, it } from "vitest";
import roman_ur from "./locales/roman_ur.json";
import review from "./locales/_review.roman_ur.json";
import { flattenLeaves, type Tree } from "./flatten";

describe("roman_ur review list", () => {
  const leaves = Object.keys(flattenLeaves(roman_ur as Tree)).sort();

  it("is marked pending human review", () => {
    expect(review.status).toBe("PENDING HUMAN REVIEW");
  });

  it("lists exactly the roman_ur leaf keys", () => {
    const listed = [...review.keys].sort();
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.filter((k) => !leaves.includes(k))).toEqual([]);
    expect(leaves.filter((k) => !listed.includes(k))).toEqual([]);
  });

  it("is not stored as a key inside roman_ur.json", () => {
    expect(Object.keys(roman_ur).some((k) => k.startsWith("_"))).toBe(false);
  });
});
