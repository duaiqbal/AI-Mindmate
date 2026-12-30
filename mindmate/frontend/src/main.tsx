import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";

import AppShell from "./AppShell";
import { AuthProvider } from "./auth/AuthProvider";
import { MotionProvider } from "./motion/MotionProvider";
import { ThemeProvider } from "./theme/ThemeProvider";
import "./theme/fonts";
import "./i18n";
import "./index.css";

const queryClient = new QueryClient();

async function enableMocks() {
  if (import.meta.env.DEV || import.meta.env.MODE === "screenshot") {
    const { startMocks } = await import("./mocks/start");
    await startMocks();
  }
}

void enableMocks().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <MotionProvider>
              <BrowserRouter>
                <AppShell />
              </BrowserRouter>
            </MotionProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
});