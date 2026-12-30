import { describe, expect, it } from "vitest";
import en from "./locales/en.json";
import roman_ur from "./locales/roman_ur.json";
import { flattenLeaves, placeholders, type Tree } from "./flatten";

const EN = flattenLeaves(en as Tree);
const UR = flattenLeaves(roman_ur as Tree);

describe("locale parity (en and roman_ur)", () => {
  it("has every en key in roman_ur", () => {
    expect(Object.keys(EN).filter((k) => !(k in UR))).toEqual([]);
  });

  it("has every roman_ur key in en", () => {
    expect(Object.keys(UR).filter((k) => !(k in EN))).toEqual([]);
  });

  it("uses the same {{placeholders}} in both languages for each key", () => {
    const bad = Object.keys(EN)
      .filter((k) => k in UR && placeholders(EN[k]).join() !== placeholders(UR[k]).join())
      .map((k) => `${k}: en [${placeholders(EN[k])}] vs roman_ur [${placeholders(UR[k])}]`);
    expect(bad).toEqual([]);
  });

  it("has no empty strings", () => {
    const empty = [...Object.entries(EN), ...Object.entries(UR)].filter(([, v]) => v.trim() === "").map(([k]) => k);
    expect(empty).toEqual([]);
  });
});
