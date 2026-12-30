import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..", "..");
const backend = path.resolve(frontend, "..", "backend");
const read = (p: string) => readFileSync(p, "utf8");

const doc = read(path.resolve(frontend, "..", "docs", "frontend_manual_check.md"));
const pkg = JSON.parse(read(path.join(frontend, "package.json"))) as {
  scripts: Record<string, string>;
};
const config = read(path.join(backend, "app", "config.py"));

describe("frontend manual check doc", () => {
  it("has the backend start commands matching the real config", () => {
    expect(doc).toContain("$env:APP_ENV = 'development'");
    expect(doc).toContain("$env:AUTH_MODE = 'dev-anonymous'");
    expect(doc).toContain("-m uvicorn app.main:app --port 8000");
    expect(doc).toContain("mindmate\\backend\\.venv");
    // Names exist in config.py and the app object is exposed by main.py.
    expect(config).toMatch(/app_env/);
    expect(config).toMatch(/auth_mode/);
    expect(config).toContain('"dev-anonymous"');
    expect(read(path.join(backend, "app", "main.py"))).toMatch(/^app = create_app\(\)/m);
  });

  it("uses the Vite dev port that the backend allows by default", () => {
    const m = /cors_allow_origins: str = Field\(default="([^"]+)"\)/.exec(config);
    expect(m).not.toBeNull();
    const origin = m![1];
    expect(origin).toBe("http://localhost:5173");
    expect(doc).toContain(origin);
    expect(doc).toContain("VITE_API_BASE_URL = 'http://localhost:8000'");
  });

  it("has the frontend commands and only real package scripts", () => {
    expect(doc).toContain("$env:VITE_SUPABASE_URL = ''");
    expect(doc).toContain("$env:VITE_SUPABASE_ANON_KEY = ''");
    expect(doc).toContain("node_modules\\.bin\\vite.cmd --mode screenshot");
    expect(doc).toContain("node_modules\\.bin\\vitest.cmd run --maxWorkers=2");
    expect(doc).toContain("node scripts/screenshots.mjs --quick");
    for (const name of ["check:budget", "check:dist"]) {
      expect(pkg.scripts[name]).toBeDefined();
      expect(doc).toContain(`npm run ${name}`);
    }
    expect(doc).toContain("$env:npm_config_cache = 'D:\\mm-dev\\npm-cache'");
  });

  it("lists the two dev triggers", () => {
    expect(doc).toContain("/sample-insight");
    expect(doc).toContain("/sample-crisis");
  });

  it("has a Release blockers section naming crisis_resources and crisis_lexicon.json", () => {
    const i = doc.indexOf("## 6. Release blockers");
    expect(i).toBeGreaterThan(-1);
    const section = doc.slice(i, doc.indexOf("\n## 7.", i));
    expect(section).toContain("crisis_resources");
    expect(section).toContain("crisis_lexicon.json");
    expect(section).toContain("PENDING HUMAN REVIEW");
    expect(section).toContain("247 keys");
  });
});
