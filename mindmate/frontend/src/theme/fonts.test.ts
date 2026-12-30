/**
 * Tests for src/theme/fonts.ts
 *
 * jsdom does not apply stylesheets, so font loading is verified by confirming
 * the CSS files exist on disk and that index.css carries the token definitions.
 */

import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

describe("fonts", () => {
  it("imports without throwing", async () => {
    // The module has only side-effect imports; importing it must not throw.
    await expect(import("./fonts")).resolves.toBeDefined();
  });

  it("fontsource Latin CSS files exist on disk", () => {
    // __dirname = <project>/src/theme — go up two levels to reach <project>/node_modules
    const root = path.resolve(
      __dirname,
      "../../node_modules/@fontsource",
    );

    const files = [
      "literata/latin-400.css",
      "literata/latin-600.css",
      "atkinson-hyperlegible-next/latin-400.css",
      "atkinson-hyperlegible-next/latin-600.css",
    ];

    for (const file of files) {
      const full = path.join(root, file);
      expect(fs.existsSync(full), `Missing font file: ${file}`).toBe(true);
    }
  });

  it("index.css contains --font-serif and --font-sans custom properties", () => {
    const cssPath = path.resolve(__dirname, "../index.css");
    const css = fs.readFileSync(cssPath, "utf8");

    expect(css).toContain("--font-serif");
    expect(css).toContain("--font-sans");
  });
});
