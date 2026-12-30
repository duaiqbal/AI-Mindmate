// Fails when a production build contains mock/sample material.
// Usage: node scripts/check-dist.mjs [--dir <dist>]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dirArg = process.argv.indexOf("--dir");
const dist = dirArg > 0 ? path.resolve(process.argv[dirArg + 1]) : path.join(root, "dist");

const FORBIDDEN_FILES = ["mockServiceWorker.js"];
const FORBIDDEN_TEXT = [
  { label: "SAMPLE-policy", test: (s) => s.includes("SAMPLE-policy") },
  { label: 'string starting with "SAMPLE "', test: (s) => /["'`]SAMPLE[ :]/.test(s) },
  { label: 'string starting with "PLACEHOLDER"', test: (s) => /["'`]PLACEHOLDER/.test(s) },
];
const TEXT_EXT = new Set([".js", ".mjs", ".css", ".html", ".json", ".map", ".txt", ".svg"]);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

if (!existsSync(dist)) {
  console.error(`check-dist: ${dist} does not exist; run the build first.`);
  process.exit(1);
}

const problems = [];
for (const file of walk(dist)) {
  const rel = path.relative(dist, file).replaceAll("\\", "/");
  if (FORBIDDEN_FILES.includes(path.basename(file))) problems.push(`${rel}: forbidden file`);
  if (!TEXT_EXT.has(path.extname(file))) continue;
  const text = readFileSync(file, "utf8");
  for (const rule of FORBIDDEN_TEXT) {
    if (rule.test(text)) problems.push(`${rel}: contains ${rule.label}`);
  }
}

if (problems.length > 0) {
  console.error("check-dist FAILED:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`check-dist ok (${dist})`);
