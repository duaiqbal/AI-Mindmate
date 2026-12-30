// Build the app in screenshot mode and serve it with `vite preview`.
// Unique outDir per run (pid + time) and a free port keep parallel runs apart.
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { build, preview } from "vite";

export const TMP_ROOT = "D:\\mm-dev\\tmp";

/**
 * Build once for a variant and start a preview server on it.
 * `env` entries (VITE_*) are set for the build only, then restored.
 * Returns { url, outDir, hasWorker, stop }. `stop()` is idempotent.
 */
export async function buildAndServe({ root, variant, env = {} }) {
  mkdirSync(TMP_ROOT, { recursive: true });
  const outDir = path.join(TMP_ROOT, `screens-build-${process.pid}-${variant}-${Date.now()}`);

  const saved = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    await build({
      root,
      mode: "screenshot",
      logLevel: "warn",
      build: { outDir, emptyOutDir: true },
    });
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }

  const hasWorker = existsSync(path.join(outDir, "mockServiceWorker.js"));
  let server;
  try {
    server = await preview({
      root,
      mode: "screenshot",
      logLevel: "warn",
      build: { outDir },
      preview: { host: "127.0.0.1", port: 0, strictPort: false, open: false },
    });
  } catch (err) {
    rmSync(outDir, { recursive: true, force: true });
    throw err;
  }
  const addr = server.httpServer.address();
  const url = `http://127.0.0.1:${addr.port}`;

  let stopped = false;
  async function stop() {
    if (stopped) return;
    stopped = true;
    try {
      server.httpServer.closeAllConnections?.();
      await server.close();
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }
  return { url, outDir, hasWorker, stop };
}
