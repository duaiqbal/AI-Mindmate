// One capture = fresh context + one page, sequential. Never parallel.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { installObservers, runChecks } from "./checks.mjs";

export const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};

// Button and status texts the scripted steps look for, per language.
const TEXT = {
  en: { agree: "I agree", send: "Send", thinking: "MindMate is thinking" },
  roman_ur: { agree: "Main raazi hoon", send: "Bhejein", thinking: "MindMate soch raha hai" },
};

export function fileName(screen, { theme, lang, viewport }) {
  return `${screen.name}-${theme}-${lang}-${viewport}.png`;
}

/** Steps run after the page loads and before the shot. Each is optional per screen. */
async function prepare(page, screen, lang) {
  const text = TEXT[lang];
  if (screen.grantConsent) {
    // The sample mocks start with no consent; agree through the real consent screen.
    await page.getByRole("button", { name: text.agree }).click();
  }
  if (screen.ready) await page.waitForSelector(screen.ready, { state: "visible" });
  if (screen.send) {
    await page.locator("#chat-input").fill(screen.send);
    await page.getByRole("button", { name: text.send, exact: true }).click();
    // Mocked reply: a second log item appears and "thinking" is gone.
    await page.waitForFunction(
      (thinking) =>
        document.querySelectorAll("ul[role=log] > li").length >= 2 &&
        !document.body.innerText.includes(thinking),
      text.thinking,
    );
  }
  // Wait until no screen shows a loading state.
  await page.waitForFunction(() => !document.querySelector("main [aria-busy=true]"));
  // The lazy chart: wait for its svg, then for the line to be drawn.
  if (screen.chart) {
    await page.waitForSelector("main [role=img] svg.recharts-surface", { state: "visible" });
    await page.waitForSelector("main path.recharts-line-curve", { state: "attached" });
  }
  await page.waitForTimeout(600);
  // Data can arrive after the screen's heading is up, and cards then fade in (opacity
  // animated by JS, so reduced motion does not stop it). Wait until every element's
  // opacity, and the page height, stay unchanged for 3 samples in a row (about 450 ms).
  await page.waitForFunction(
    () => {
      const snap =
        document.documentElement.scrollHeight +
        "|" +
        [...document.body.querySelectorAll("*")].map((e) => getComputedStyle(e).opacity).join(",");
      const s = (window.__settle ??= { snap: "", n: 0 });
      s.n = s.snap === snap ? s.n + 1 : 0;
      s.snap = snap;
      return s.n >= 3;
    },
    undefined,
    { polling: 150 },
  );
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
  const entry = {
    screen: screen.name,
    lang,
    theme,
    viewport,
    file,
    ok: false,
    errors: [],
    failures: [],
    warnings: [],
    stats: {},
  };
  const context = await browser.newContext({
    ...VIEWPORTS[viewport],
    colorScheme: theme === "dusk" ? "dark" : "light",
    reducedMotion: "reduce",
    locale: lang === "en" ? "en-US" : "en-PK",
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    await page.addInitScript(
      ([t, l]) => {
        localStorage.setItem("mindmate.theme", t);
        localStorage.setItem("mindmate.lang", l);
      },
      [theme, lang],
    );
    await installObservers(page);
    page.on("console", (m) => m.type() === "error" && entry.errors.push(`console: ${m.text()}`));
    page.on("pageerror", (e) => entry.errors.push(`pageerror: ${e.message}`));
    await page.goto(`${baseUrl[screen.variant]}${screen.route}`, { waitUntil: "load" });
    await page.waitForSelector(screen.consentReady ?? screen.ready, { state: "visible" });
    await prepare(page, screen, lang);
    await page.evaluate(() => document.fonts.ready);
    const checks = await runChecks(page, VIEWPORTS[viewport].viewport.width);
    entry.failures = checks.failures;
    entry.warnings = checks.warnings;
    entry.stats = checks.stats;
    mkdirSync(outDir, { recursive: true });
    await page.screenshot({ path: path.join(outDir, file), fullPage: true });
    entry.ok = entry.errors.length === 0 && entry.failures.length === 0;
  } catch (err) {
    entry.errors.push(`capture failed: ${err?.message ?? err}`);
  } finally {
    await context.close().catch(() => {});
  }
  return entry;
}
