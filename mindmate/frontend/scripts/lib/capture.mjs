// One capture = fresh context + one page, sequential. Never parallel.
import { mkdirSync } from "node:fs";
import path from "node:path";

export const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

export function fileName(screen, { theme }) {
  return `${screen.name}-${theme}.png`;
}

/** Steps run after the page loads and before the shot. Each is optional per screen. */
async function prepare(page, screen) {
  if (screen.grantConsent) {
    // The sample mocks start with no consent; agree through the real consent screen.
    await page.getByRole("button", { name: "I agree" }).click();
  }
  if (screen.ready) await page.waitForSelector(screen.ready, { state: "visible" });
  if (screen.send) {
    await page.locator("#chat-input").fill(screen.send);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    // Mocked reply: a second log item appears and "thinking" is gone.
    await page.waitForFunction(
      () =>
        document.querySelectorAll("ul[role=log] > li").length >= 2 &&
        !document.body.innerText.includes("MindMate is thinking"),
    );
  }
  // Wait until no screen shows a loading state.
  await page.waitForFunction(() => !document.querySelector("main [aria-busy=true]"));
  await page.waitForTimeout(600);
  // Clicking "I agree" scrolls <main>; start every shot from its top.
  await page.evaluate(() => {
    const main = document.querySelector("main");
    if (main) main.scrollTop = 0;
  });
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
    await page.addInitScript((t) => localStorage.setItem("mindmate.theme", t), theme);
    page.on("console", (m) => m.type() === "error" && entry.errors.push(`console: ${m.text()}`));
    page.on("pageerror", (e) => entry.errors.push(`pageerror: ${e.message}`));
    await page.goto(`${baseUrl[screen.variant]}${screen.route}`, { waitUntil: "load" });
    await page.waitForSelector(screen.consentReady ?? screen.ready, { state: "visible" });
    await prepare(page, screen);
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
