/**
 * Task 1.2 — Token presence and contrast tests.
 *
 * Test 1: every --sk-* token that exists in :root (Dawn) must also
 *         exist in :root[data-theme="dusk"], and vice-versa.
 *
 * Test 2: for every pair in contrastPairs, compute the WCAG 2.x relative
 *         luminance from the hex values in index.css and assert the
 *         contrast ratio >= pair.minRatio.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { contrastPairs } from "./contrastPairs";

// ── Helpers ──────────────────────────────────────────────────────────────────

const CSS_PATH = resolve(__dirname, "../index.css");

/** Read the raw CSS once. */
function readCss(): string {
  return readFileSync(CSS_PATH, "utf-8");
}

/**
 * Extract all `--sk-*` token names from a CSS rule block.
 * We locate the block by its selector text and pull out every `--sk-*` name.
 */
function extractTokenNames(css: string, selector: string): Set<string> {
  // Find the selector and capture the content between its braces.
  // We allow for the selector to have extra text after it (e.g. attributes).
  const escapedSelector = selector.replace(/[[\]"=]/g, "\\$&");
  const pattern = new RegExp(escapedSelector + "\\s*\\{([^}]+)\\}", "s");
  const match = css.match(pattern);
  if (!match) return new Set();
  const block = match[1];
  const names = new Set<string>();
  for (const m of block.matchAll(/--sk-([\w-]+)\s*:/g)) {
    names.add(m[1]);
  }
  return names;
}

/**
 * Extract all `--sk-*` token values from a CSS rule block.
 * Returns a map of name (without `--sk-` prefix) → hex string.
 * Lines that use var() (aliases) are excluded because they are not hex values.
 */
function extractTokenValues(css: string, selector: string): Map<string, string> {
  const escapedSelector = selector.replace(/[[\]"=]/g, "\\$&");
  const pattern = new RegExp(escapedSelector + "\\s*\\{([^}]+)\\}", "s");
  const match = css.match(pattern);
  if (!match) return new Map();
  const block = match[1];
  const map = new Map<string, string>();
  for (const m of block.matchAll(/--sk-([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/g)) {
    map.set(m[1], m[2]);
  }
  return map;
}

// ── WCAG 2.x luminance ───────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  if (h.length === 3) {
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  // 6-digit (8-digit: ignore alpha)
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const sRGB = c / 255;
    return sRGB <= 0.04045 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("Colour tokens", () => {
  const css = readCss();

  describe("Token presence", () => {
    it("every --sk-* token in :root is also in :root[data-theme='dusk'], and vice-versa", () => {
      const dawnTokens = extractTokenNames(css, ":root");
      const duskTokens = extractTokenNames(css, ':root[data-theme="dusk"]');

      const missingFromDusk: string[] = [];
      for (const name of dawnTokens) {
        if (!duskTokens.has(name)) missingFromDusk.push(`--sk-${name}`);
      }

      const missingFromDawn: string[] = [];
      for (const name of duskTokens) {
        if (!dawnTokens.has(name)) missingFromDawn.push(`--sk-${name}`);
      }

      if (missingFromDusk.length > 0 || missingFromDawn.length > 0) {
        const lines: string[] = [];
        if (missingFromDusk.length > 0) {
          lines.push(`Missing from :root[data-theme="dusk"]: ${missingFromDusk.join(", ")}`);
        }
        if (missingFromDawn.length > 0) {
          lines.push(`Missing from :root: ${missingFromDawn.join(", ")}`);
        }
        expect.fail(lines.join("\n"));
      }

      // At minimum all 23 named tokens should be present in both blocks.
      expect(dawnTokens.size).toBeGreaterThanOrEqual(23);
      expect(duskTokens.size).toBeGreaterThanOrEqual(23);
    });
  });

  describe("Contrast ratios", () => {
    const dawnValues = extractTokenValues(css, ":root");
    const duskValues = extractTokenValues(css, ':root[data-theme="dusk"]');

    for (const pair of contrastPairs) {
      const values = pair.theme === "dawn" ? dawnValues : duskValues;

      it(`${pair.name}: ratio >= ${pair.minRatio}`, () => {
        const fgHex = values.get(pair.fgToken);
        const bgHex = values.get(pair.bgToken);

        if (!fgHex) {
          expect.fail(
            `Token --sk-${pair.fgToken} not found in ${pair.theme} theme block of index.css`
          );
        }
        if (!bgHex) {
          expect.fail(
            `Token --sk-${pair.bgToken} not found in ${pair.theme} theme block of index.css`
          );
        }

        const ratio = contrastRatio(fgHex, bgHex);
        expect(
          ratio,
          `${pair.name}: got ${ratio.toFixed(2)} (fg=${fgHex}, bg=${bgHex}), need >= ${pair.minRatio}`
        ).toBeGreaterThanOrEqual(pair.minRatio);
      });
    }
  });
});
