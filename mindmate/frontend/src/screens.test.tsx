import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import AppShell from "./AppShell";
import { AuthProvider } from "./auth/AuthProvider";
import i18n from "./i18n";
import { server } from "./mocks/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  // The chat screen asks for an opener on mount; answer it without the backend.
  server.use(
    http.post("*/v1/chat/opener", () =>
      HttpResponse.json({
        opener: null,
        language: "en",
        seeds_version: "test",
        source: "none",
      }),
    ),
  );
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderApp() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={null}>
      <MemoryRouter initialEntries={["/"]}>
        <AppShell />
      </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("app screens", () => {
  it("shows consent gate first and reveals nav after agreeing", async () => {
    await i18n.changeLanguage("en");
    renderApp();
    // consent visible, nav not yet
    expect(await screen.findByText("Before we begin")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "I understand and agree" }));
    // after consent, primary nav appears
    await waitFor(() =>
      expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument(),
    );
  });

  it("logs a mood via the mock API", async () => {
    await i18n.changeLanguage("en");
    renderApp();
    fireEvent.click(await screen.findByRole("button", { name: "I understand and agree" }));
    fireEvent.click(await screen.findByRole("link", { name: "Check-in" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Very good" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    await waitFor(() =>
      expect(screen.getByText(/^Saved at /)).toBeInTheDocument(),
    );
  });
});