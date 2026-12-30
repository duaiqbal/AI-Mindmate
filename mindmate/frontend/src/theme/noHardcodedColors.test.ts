/**
 * Task 1.2 — No hard-coded colour values in source files.
 *
 * Scans every .ts and .tsx file under src/ (excluding src/theme/ itself,
 * which legitimately contains hex values for testing) and fails if any file
 * contains:
 *   - Hex colour literals:  #abc  #aabbcc  #aabbccdd
 *   - Inline rgb( or hsl( function calls
 *   - Tailwind default palette utility classes:
 *     (bg|text|border|ring)-(red|blue|green|yellow|purple|pink|gray|slate|zinc)-<number>
 *
 * This keeps colour exclusively in the design-token layer (index.css).
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve, join, relative } from "node:path";
import { describe, it, expect } from "vitest";

// ── File collection ──────────────────────────────────────────────────────────

const SRC_DIR = resolve(__dirname, "..");
const THEME_DIR = resolve(__dirname); // src/theme/ — excluded

/** Recursively collect all .ts and .tsx files under a directory. */
function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { recursive: true } as Parameters<typeof readdirSync>[1])) {
    const fullPath = join(dir, entry as string);
    try {
      const stat = statSync(fullPath);
      if (!stat.isFile()) continue;
    } catch {
      continue;
    }
    if (!fullPath.endsWith(".ts") && !fullPath.endsWith(".tsx")) continue;
    // Exclude src/theme/ — it may contain hex values for the contrast tests.
    if (fullPath.startsWith(THEME_DIR + "\\") || fullPath.startsWith(THEME_DIR + "/")) continue;
    // Exclude *.d.ts
    if (fullPath.endsWith(".d.ts")) continue;
    results.push(fullPath);
  }
  return results;
}

// ── Patterns to detect ───────────────────────────────────────────────────────

/** Matches #rgb, #rrggbb, #rrggbbaa hex literals. */
const HEX_COLOR = /#[0-9a-fA-F]{3,8}\b/g;

/** Matches inline rgb( and hsl( colour functions (not CSS custom-property references). */
const RGB_HSL = /\b(?:rgb|hsl)\s*\(/g;

/** Tailwind default palette classes, e.g. bg-red-500, text-blue-200. */
const TAILWIND_DEFAULT = /\b(?:bg|text|border|ring)-(?:red|blue|green|yellow|purple|pink|gray|slate|zinc)-\d+\b/g;

interface Violation {
  file: string;
  kind: string;
  matches: string[];
}

// ── Scan ─────────────────────────────────────────────────────────────────────

const sourceFiles = collectSourceFiles(SRC_DIR);
const violations: Violation[] = [];

for (const filePath of sourceFiles) {
  const content = readFileSync(filePath, "utf-8");
  const relPath = relative(SRC_DIR, filePath);

  const hexMatches = Array.from(content.matchAll(HEX_COLOR), (m) => m[0]);
  const rgbHslMatches = Array.from(content.matchAll(RGB_HSL), (m) => m[0]);
  const tailwindMatches = Array.from(content.matchAll(TAILWIND_DEFAULT), (m) => m[0]);

  if (hexMatches.length > 0) {
    violations.push({ file: relPath, kind: "hex colour", matches: hexMatches });
  }
  if (rgbHslMatches.length > 0) {
    violations.push({ file: relPath, kind: "rgb/hsl function", matches: rgbHslMatches });
  }
  if (tailwindMatches.length > 0) {
    violations.push({ file: relPath, kind: "Tailwind default palette class", matches: tailwindMatches });
  }
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("No hard-coded colours in source files", () => {
  it("scanned at least one source file", () => {
    expect(sourceFiles.length).toBeGreaterThan(0);
  });

  if (violations.length === 0) {
    it("no hard-coded colours found", () => {
      expect(violations).toHaveLength(0);
    });
  } else {
    for (const v of violations) {
      it(`${v.file}: no ${v.kind}`, () => {
        expect.fail(
          `${v.file} contains ${v.kind}(s): ${v.matches.slice(0, 5).join(", ")}${v.matches.length > 5 ? ` … (${v.matches.length - 5} more)` : ""}`
        );
      });
    }
  }
});
