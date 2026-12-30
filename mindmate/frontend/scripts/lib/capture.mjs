// One capture = fresh context + one page, sequential. Never parallel.
import { mkdirSync } from "node:fs";
import path from "node:path";

export const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

export function fileName(screen, { lang, theme, viewport }) {
  return `${screen.name}__${lang}-${theme}-${viewport}.png`;
}

/** Capture one screen. Returns a report entry; never throws. */
export async function capture(browser, baseUrl, screen, opts, outDir) {
  const { lang, theme, viewport } = opts;
  const file = fileName(screen, opts);
  const entry = { screen: screen.name, lang, theme, viewport, file, ok: false, errors: [] };
  const context = await browser.newContext({
    ...VIEWPORTS[viewport],
    colorScheme: theme === "dusk" ? "dark" : "light",
    reducedMotion: "reduce",
    locale: lang === "en" ? "en-US" : "en-PK",
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.on("console", (m) => m.type() === "error" && entry.errors.push(`console: ${m.text()}`));
    page.on("pageerror", (e) => entry.errors.push(`pageerror: ${e.message}`));
    await page.goto(`${baseUrl[screen.variant]}${screen.route}`, { waitUntil: "load" });
    await page.waitForSelector(screen.ready, { state: "visible" });
    await page.evaluate(() => document.fonts.ready);
    mkdirSync(outDir, { recursive: true });
    await page.screenshot({ path: path.join(outDir, file), fullPage: true });
    entry.ok = true;
  } catch (err) {
    entry.errors.push(`capture failed: ${err?.message ?? err}`);
  } finally {
    await context.close().catch(() => {});
  }
  return entry;
}
