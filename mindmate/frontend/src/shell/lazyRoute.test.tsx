import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import AppShell from "../AppShell";
import { AuthProvider } from "../auth/AuthProvider";
import i18n from "../i18n";
import { server } from "../mocks/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("Gate: lazy screens", () => {
  it("renders a lazy screen and RouteFocus focuses its h1 after navigation", async () => {
    await i18n.changeLanguage("en");
    server.use(
      http.get("*/v1/consent", () =>
        HttpResponse.json([
          { id: "c1", consent_type: "data_processing", granted_at: "2025-01-01T00:00:00Z", revoked_at: null },
        ]),
      ),
      http.post("*/v1/chat/opener", () =>
        HttpResponse.json({ opener: null, language: "en", seeds_version: "t", source: "none" }),
      ),
    );
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider client={null}>
          <MemoryRouter initialEntries={["/talk"]}>
            <AppShell />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );
    const nav = await screen.findByRole("navigation", { name: "Main" });
    fireEvent.click(Array.from(nav.querySelectorAll("a")).find((a) => a.textContent === "Settings")!);
    const h1 = await screen.findByRole("heading", { level: 1, name: "Settings" });
    await waitFor(() => expect(document.activeElement).toBe(h1));
    expect(document.title).toBe("Settings · MindMate");
  });
});
