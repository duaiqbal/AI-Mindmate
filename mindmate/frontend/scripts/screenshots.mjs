// Screenshot harness (task 4.1 skeleton: login + shell, phone, Dawn, English).
// Usage: node scripts/screenshots.mjs [--only login,shell] [--quick] [--out <dir>]
// Builds with `vite build --mode screenshot`, serves with `vite preview`, drives
// one headless Chromium shell, one page at a time. Cleans up on every exit path.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:\\mm-dev\\ms-playwright";

import { chromium } from "playwright";
import { capture } from "./lib/capture.mjs";
import { installGuards, onCleanup, runCleanup } from "./lib/cleanup.mjs";
import { buildAndServe } from "./lib/server.mjs";

const TIMEOUT_MS = 30 * 60 * 1000; // the full matrix is 176 sequential captures
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// `variant` picks the build: "login" needs a (placeholder, unused) Supabase
// config so the app starts signed-out; "dev" has none and lands in dev mode.
// `grantConsent`: the mocks start with no consent, so app screens click "I agree" first.
// `send`: type this into the composer and send it, then wait for the mocked reply.
const app = (name, route, ready = "main h1", extra = {}) => ({
  name,
  variant: "dev",
  route,
  consentReady: "#consent-title",
  grantConsent: true,
  ready,
  ...extra,
});
const SCREENS = [
  { name: "login", variant: "login", route: "/", ready: "input[type=email]" },
  { name: "consent", variant: "dev", route: "/talk", ready: "#consent-title" },
  app("talk-empty", "/talk", "#chat-input"),
  app("talk-insight", "/talk?scene=insight", "#chat-input", { send: "I keep feeling tense before exams." }),
  app("talk-crisis", "/talk?scene=crisis", "#chat-input", { send: "I do not know how to go on." }),
  app("check-in", "/check-in"),
  app("patterns", "/patterns"),
  app("trends", "/trends?scene=trend", "main h1", { chart: true }),
  app("memory", "/memory"),
  app("settings", "/settings"),
  { name: "help", variant: "dev", route: "/help", ready: "main h1" },
];
const VARIANT_ENV = {
  login: {
    VITE_SUPABASE_URL: "http://127.0.0.1:9",
    VITE_SUPABASE_ANON_KEY: "screenshot-placeholder-key",
  },
  dev: { VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" },
};

function parseArgs(argv) {
  const args = { only: null, quick: false, out: "D:\\mm-dev\\screens" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--quick") args.quick = true;
    else if (a === "--only") args.only = (argv[++i] ?? "").split(",").filter(Boolean);
    else if (a === "--out") args.out = argv[++i];
    else throw new Error(`Unknown option: ${a}`);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const screens = args.only ? SCREENS.filter((s) => args.only.includes(s.name)) : SCREENS;
  if (screens.length === 0) throw new Error(`No screen matches --only ${args.only}`);
  const matrix = [];
  if (args.quick) matrix.push({ lang: "en", theme: "dawn", viewport: "phone" });
  else {
    for (const viewport of ["phone", "desktop"])
      for (const lang of ["en", "roman_ur"])
        for (const theme of ["dawn", "dusk"]) matrix.push({ lang, theme, viewport });
  }

  const report = { startedAt: new Date().toISOString(), quick: args.quick, captures: [], failures: [], notes: [] };
  mkdirSync(args.out, { recursive: true });

  const baseUrl = {};
  for (const variant of [...new Set(screens.map((s) => s.variant))]) {
    const srv = await buildAndServe({ root, variant, env: VARIANT_ENV[variant] });
    onCleanup(() => srv.stop());
    baseUrl[variant] = srv.url;
    report.notes.push(`${variant}: mockServiceWorker.js in screenshot build = ${srv.hasWorker}`);
  }

  const browser = await chromium.launch({ headless: true });
  onCleanup(() => browser.close());

  for (const screen of screens) {
    for (const cell of matrix) {
      const entry = await capture(browser, baseUrl, screen, cell, args.out);
      report.captures.push(entry);
      if (!entry.ok) report.failures.push(entry);
      console.log(`${entry.ok ? "ok  " : "FAIL"} ${entry.file} (${entry.warnings.length} warn)`);
      for (const m of [...entry.errors, ...entry.failures]) console.log(`       ${m}`);
    }
  }

  report.finishedAt = new Date().toISOString();
  writeFileSync(path.join(args.out, "report.json"), JSON.stringify(report, null, 2));
  return report.failures.length === 0 ? 0 : 1;
}

const clearTimer = installGuards(TIMEOUT_MS);
let code = 1;
try {
  code = await main();
} catch (err) {
  console.error(err?.stack ?? err);
} finally {
  clearTimer();
  await runCleanup();
}
process.exit(code);
