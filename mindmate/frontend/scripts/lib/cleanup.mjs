// Cleanup stack: every resource registers a closer; runCleanup() runs them in
// reverse order once, from finally blocks, signals, and the overall timeout.
const closers = [];
let ran = null;

export function onCleanup(fn) {
  closers.push(fn);
}

export function runCleanup() {
  if (!ran) {
    ran = (async () => {
      while (closers.length) {
        const fn = closers.pop();
        try {
          await fn();
        } catch (err) {
          console.error("cleanup error:", err?.message ?? err);
        }
      }
    })();
  }
  return ran;
}

/** Install SIGINT/SIGTERM handlers and an overall timeout; all clean up then exit. */
export function installGuards(timeoutMs) {
  const bail = (reason, code) => async () => {
    console.error(reason);
    await runCleanup();
    process.exit(code);
  };
  process.once("SIGINT", bail("Interrupted (SIGINT); cleaning up.", 130));
  process.once("SIGTERM", bail("Terminated (SIGTERM); cleaning up.", 143));
  const timer = setTimeout(
    bail(`Overall timeout of ${timeoutMs} ms reached; cleaning up.`, 124),
    timeoutMs,
  );
  timer.unref();
  return () => clearTimeout(timer);
}
