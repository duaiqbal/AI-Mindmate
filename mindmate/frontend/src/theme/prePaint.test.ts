import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

import { htmlLangFor } from "../i18n/language";

const html = readFileSync(resolve(__dirname, "../../index.html"), "utf-8");
const script = /<script id="pre-paint">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

function run(stored: { theme?: string; lang?: string }, prefersDark: boolean) {
  localStorage.clear();
  if (stored.theme !== undefined) localStorage.setItem("mindmate.theme", stored.theme);
  if (stored.lang !== undefined) localStorage.setItem("mindmate.lang", stored.lang);
  window.matchMedia = (() => ({ matches: prefersDark })) as unknown as typeof window.matchMedia;
  new Function(script)();
  const d = document.documentElement;
  return { theme: d.getAttribute("data-theme"), lang: d.getAttribute("lang") };
}

beforeEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.setAttribute("lang", "en");
});

describe("pre-paint script", () => {
  it("is present in the head before the module script, with a favicon and theme-color meta", () => {
    expect(script).not.toBe("");
    expect(html.indexOf('id="pre-paint"')).toBeLessThan(html.indexOf('type="module"'));
    expect(html).toContain('<meta name="theme-color"');
    expect(html).toContain('rel="icon"');
    expect(script).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)\s*\(/);
  });

  it.each([
    [undefined, false, "dawn"],
    [undefined, true, "dusk"],
    ["system", true, "dusk"],
    ["system", false, "dawn"],
    ["dawn", true, "dawn"],
    ["dusk", false, "dusk"],
    ["junk", true, "dusk"],
  ] as const)("theme %s, dark=%s gives %s", (stored, dark, expected) => {
    expect(run({ theme: stored }, dark).theme).toBe(expected);
  });

  it.each([
    [undefined, "en"],
    ["en", "en"],
    ["roman_ur", "ur-Latn"],
    ["ur", "en"],
  ] as const)("lang %s gives %s and matches htmlLangFor", (stored, expected) => {
    const lang = run({ lang: stored }, false).lang;
    expect(lang).toBe(expected);
    expect(lang).toBe(htmlLangFor(stored ?? "en"));
  });

  it("does not throw when storage fails", () => {
    window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia;
    const orig = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error("denied");
    };
    try {
      expect(() => new Function(script)()).not.toThrow();
    } finally {
      Storage.prototype.getItem = orig;
    }
  });
});

describe("localStorage key whitelist", () => {
  const ALLOWED = new Set(["mindmate.theme", "mindmate.lang", "mindmate.crisisResources.v1"]);
  const SRC = resolve(__dirname, "..");

  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) return files(p);
      return /\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p) ? [p] : [];
    });
  }

  it("source and index.html reference only the allowed mindmate.* keys", () => {
    const found = new Set<string>();
    for (const f of [...files(SRC)]) {
      for (const m of readFileSync(f, "utf-8").matchAll(/["'`](mindmate\.[A-Za-z0-9_.]+)["'`]/g)) found.add(m[1]);
    }
    for (const m of html.matchAll(/["'](mindmate\.[A-Za-z0-9_.]+)["']/g)) found.add(m[1]);
    expect([...found].filter((k) => !ALLOWED.has(k))).toEqual([]);
    expect(found).toEqual(ALLOWED);
  });
});
