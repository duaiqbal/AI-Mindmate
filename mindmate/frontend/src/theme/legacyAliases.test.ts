/**
 * Every LEGACY alias in index.css must resolve to an existing --sk-* token.
 * Later screen tasks remove each alias as screens move to Sukoon names; when
 * an alias line is deleted this test simply has one fewer entry to check.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../index.css"), "utf-8");

function between(start: string, end: string): string {
  const a = css.indexOf(start);
  const b = css.indexOf(end);
  return a >= 0 && b > a ? css.slice(a, b) : "";
}

const legacy = between("LEGACY-ALIASES-START", "LEGACY-ALIASES-END");
const aliases = Array.from(
  legacy.matchAll(/--color-([\w-]+)\s*:\s*var\(--sk-([\w-]+)\)/g),
  (m) => ({ name: m[1], token: m[2] }),
);
const rootBlock = css.match(/:root\s*\{([^}]+)\}/s)?.[1] ?? "";
const duskBlock = css.match(/:root\[data-theme="dusk"\]\s*\{([^}]+)\}/s)?.[1] ?? "";

describe("legacy colour aliases", () => {
  it("block exists", () => {
    expect(legacy).not.toBe("");
  });

  for (const { name, token } of aliases) {
    it(`--color-${name} resolves to --sk-${token} in Dawn and Dusk`, () => {
      expect(rootBlock).toMatch(new RegExp(`--sk-${token}\\s*:`));
      expect(duskBlock).toMatch(new RegExp(`--sk-${token}\\s*:`));
    });
  }
});
