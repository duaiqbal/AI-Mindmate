/*
  Chooses the MSW handler set by Vite mode. Mock modules are imported
  dynamically inside the branches, so production starts nothing.
*/
export async function startMocks(): Promise<void> {
  const screenshot = import.meta.env.MODE === "screenshot";
  if (!screenshot && !import.meta.env.DEV) return;

  const { setupWorker } = await import("msw/browser");
  let handlers;
  if (screenshot) {
    const { createSampleHandlers } = await import("./sampleHandlers");
    handlers = createSampleHandlers();
  } else {
    ({ devHandlers: handlers } = await import("./devHandlers"));
  }
  await setupWorker(...handlers).start({ quiet: true });
}
