import { rmSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";

// Production builds must not ship the MSW worker (it lives in public/ for dev and
// `--mode screenshot`). Other builds keep it.
function dropMockWorkerInProduction(): Plugin {
  let outDir = "";
  let isProduction = false;
  return {
    name: "drop-mock-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      isProduction = config.mode === "production";
    },
    closeBundle() {
      if (isProduction) rmSync(path.join(outDir, "mockServiceWorker.js"), { force: true });
    },
  };
}

// defineConfig from vitest/config extends Vite's config with the `test` field.
// Tailwind v4 is wired through its Vite plugin (no tailwind.config.js / PostCSS).
export default defineConfig({
  plugins: [react(), tailwindcss(), dropMockWorkerInProduction()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
