// Prints bundle sizes from dist/ and compares them with perf-budget.json.
// Warns and exits 0 when over budget; `--strict` exits 1 instead.
// Usage: node scripts/check-budget.mjs [--dir <dist>] [--strict]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const dirArg = argv.indexOf("--dir");
const dist = dirArg >= 0 ? path.resolve(argv[dirArg + 1]) : path.join(root, "dist");
const strict = argv.includes("--strict");
const budget = JSON.parse(readFileSync(path.join(root, "perf-budget.json"), "utf8"));

if (!existsSync(path.join(dist, "index.html"))) {
  console.error(`check-budget: no build in ${dist}; run the build first.`);
  process.exit(1);
}

const size = (rel) => statSync(path.join(dist, rel)).size;
const html = readFileSync(path.join(dist, "index.html"), "utf8");
const localPath = (u) => u.replace(/^\.?\//, "");

// Initial JS = the module entry plus its modulepreload links (static imports).
const entry = [...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map((m) => localPath(m[1]));
const preload = [...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map((m) => localPath(m[1]));
const initial = [...new Set([...entry, ...preload])];

const assets = existsSync(path.join(dist, "assets")) ? readdirSync(path.join(dist, "assets")).map((n) => `assets/${n}`) : [];
const js = assets.filter((f) => f.endsWith(".js"));
const css = assets.filter((f) => f.endsWith(".css"));
const fonts = assets.filter((f) => /\.(woff2?|ttf|otf)$/.test(f));
const sum = (files) => files.reduce((n, f) => n + size(f), 0);

const rows = [
  { name: "entry JS (largest module script)", value: Math.max(0, ...entry.map(size)), limit: budget.entryJsBytes },
  { name: "initial JS (entry + preloads)", value: sum(initial), limit: budget.initialJsBytes },
  { name: "CSS", value: sum(css), limit: budget.cssBytes },
  { name: "largest JS chunk", value: Math.max(0, ...js.map(size)), limit: budget.maxChunkBytes },
  { name: "font bytes", value: sum(fonts), limit: budget.fontBytes },
  { name: "font files", value: fonts.length, limit: budget.fontFiles },
];

let over = 0;
for (const r of rows) {
  const bad = r.value > r.limit;
  if (bad) over++;
  console.log(`${bad ? "OVER" : "ok  "}  ${r.name}: ${r.value} (limit ${r.limit})`);
}
console.log(`JS chunks: ${js.length}, initial files: ${initial.length}`);

if (over > 0) {
  console.log(`check-budget: ${over} limit(s) exceeded${strict ? "" : " (warning only until code splitting, task 10.2)"}`);
  process.exit(strict ? 1 : 0);
}
console.log("check-budget ok");
