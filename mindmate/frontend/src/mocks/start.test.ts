// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

const loaded: string[] = [];
vi.mock("msw/browser", () => {
  loaded.push("msw/browser");
  return { setupWorker: () => ({ start: async () => undefined }) };
});
vi.mock("./sampleHandlers", () => {
  loaded.push("sampleHandlers");
  return { createSampleHandlers: () => [] };
});
vi.mock("./devHandlers", () => {
  loaded.push("devHandlers");
  return { devHandlers: [] };
});

import { startMocks } from "./start";

describe("startMocks", () => {
  it("production imports and starts nothing", async () => {
    vi.stubEnv("MODE", "production");
    vi.stubEnv("DEV", false);
    await startMocks();
    expect(loaded).toEqual([]);
    vi.unstubAllEnvs();
  });

  it("screenshot mode loads the sample handlers", async () => {
    vi.stubEnv("MODE", "screenshot");
    await startMocks();
    expect(loaded).toContain("sampleHandlers");
    expect(loaded).not.toContain("devHandlers");
    vi.unstubAllEnvs();
  });

  it("production code imports mock modules only dynamically", () => {
    for (const file of ["main.tsx", "mocks/start.ts"]) {
      const src = readFileSync(resolve(__dirname, "..", file), "utf8");
      expect(src).not.toMatch(/^import[^\n]*["'][^"']*(handlers|sampleHandlers|devHandlers|browser|server|fixtures)["']/m);
      expect(src).not.toMatch(/^import[^\n]*["']msw/m);
    }
  });
});
