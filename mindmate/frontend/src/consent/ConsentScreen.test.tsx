import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import AppShell from "../AppShell";
import { AuthProvider } from "../auth/AuthProvider";
import i18n from "../i18n";
import { server } from "../mocks/server";
import { ConsentScreen } from "./ConsentScreen";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(async () => {
  await i18n.changeLanguage("en");
});

const DISCLOSURES = ["What is saved", "How replies are written", "Who can see it", "You stay in control"];

describe("ConsentScreen", () => {
  function renderScreen(onConsent = vi.fn(), onDecline = vi.fn()) {
    render(<ConsentScreen onConsent={onConsent} onDecline={onDecline} />);
    return { onConsent, onDecline };
  }

  it("has one h1 and an always-visible rules list", () => {
    renderScreen();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Before we begin" })).toBeInTheDocument();
    const rules = screen.getByRole("region", { name: "What MindMate never does" });
    expect(within(rules).getAllByRole("listitem")).toHaveLength(4);
    expect(within(rules).getByText(/never diagnoses you/)).toBeVisible();
  });

  it("has four disclosures, collapsed, that expand", () => {
    renderScreen();
    for (const name of DISCLOSURES) {
      const btn = screen.getByRole("button", { name });
      expect(btn).toHaveAttribute("aria-expanded", "false");
    }
    expect(screen.queryByText(/Names are not masked/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "How replies are written" }));
    expect(screen.getByRole("button", { name: "How replies are written" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Names are not masked/)).toBeInTheDocument();
  });

  it("gives both buttons the same class list and no checkbox", () => {
    renderScreen();
    const agree = screen.getByRole("button", { name: "I agree" });
    const notNow = screen.getByRole("button", { name: "Not now" });
    expect(agree.className).toBe(notNow.className);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(document.querySelector("input")).toBeNull();
  });

  it("calls onConsent on I agree and onDecline on Not now", () => {
    const { onConsent, onDecline } = renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "I agree" }));
    expect(onConsent).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onDecline).toHaveBeenCalledTimes(1);
  });
});

describe("consent gate", () => {
  it("Not now shows the declined view without posting; Read it again returns", async () => {
    const posts: string[] = [];
    server.use(
      http.get("*/v1/consent", () => HttpResponse.json([])),
      http.post("*/v1/consent", () => {
        posts.push("POST");
        return HttpResponse.json({}, { status: 201 });
      }),
    );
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

    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    const declined = await screen.findByRole("heading", { level: 1, name: "That's okay" });
    const view = declined.closest("section") as HTMLElement;
    expect(within(view).getByRole("link", { name: "Help now" })).toHaveAttribute("href", "/help");
    expect(posts).toHaveLength(0);

    fireEvent.click(within(view).getByRole("button", { name: "Read it again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Before we begin" })).toBeInTheDocument();
    await waitFor(() => expect(posts).toHaveLength(0));
  });
});
