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
  build: {
    rollupOptions: {
      output: {
        // Stable vendor chunks: the app entry stays small and library code is cached
        // across releases. Only libraries the first paint needs are named here; Recharts
        // and supabase-js stay in their own lazy chunks.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "vendor-react";
          if (/node_modules[\\/](react-router|react-router-dom|@remix-run)[\\/]/.test(id)) return "vendor-router";
          if (/node_modules[\\/](@tanstack)[\\/]/.test(id)) return "vendor-query";
          if (/node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return "vendor-motion";
          return undefined;
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
