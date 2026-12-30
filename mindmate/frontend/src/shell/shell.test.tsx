import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import AppShell from "../AppShell";
import { AuthProvider } from "../auth/AuthProvider";
import type { AuthClientLike } from "../auth/context";
import { createFakeAuthClient } from "../auth/testing";
import i18n from "../i18n";
import { server } from "../mocks/server";

const CONSENT = {
  id: "c1",
  consent_type: "data_processing",
  granted_at: "2025-01-01T00:00:00Z",
  revoked_at: null,
};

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
  server.use(
    http.post("*/v1/chat/opener", () =>
      HttpResponse.json({ opener: null, language: "en", seeds_version: "t", source: "none" }),
    ),
  );
});

/** client null = dev status; a fake client with no session = signed out. */
function renderAt(path: string, client: AuthClientLike | null = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <AppShell />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function withConsent() {
  server.use(http.get("*/v1/consent", () => HttpResponse.json([CONSENT])));
}

const signedOut = () => createFakeAuthClient(null).client;
const signedIn = () => createFakeAuthClient({ access_token: "fake-token" }).client;

describe("shell: skip link and landmarks", () => {
  it("skip link is the first focusable element and targets #main", async () => {
    renderAt("/talk", signedOut());
    await screen.findByLabelText("Email");
    const first = document.querySelector<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    expect(first).toBe(screen.getByRole("link", { name: "Skip to content" }));
    expect(first).toHaveAttribute("href", "#main");
    const main = document.getElementById("main");
    expect(main?.tagName).toBe("MAIN");
    expect(main).toHaveAttribute("tabindex", "-1");
  });
});

describe("shell: Help now", () => {
  it("is present when signed out", async () => {
    renderAt("/talk", signedOut());
    await screen.findByLabelText("Email");
    expect(screen.getByRole("link", { name: "Help now" })).toHaveAttribute("href", "/help");
  });

  it("is present on the consent screen", async () => {
    renderAt("/talk");
    expect(await screen.findByText("Before we begin")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Help now" })).toHaveAttribute("href", "/help");
  });

  it("is present in the app", async () => {
    withConsent();
    renderAt("/talk");
    await screen.findByRole("navigation", { name: "Main" });
    expect(screen.getByRole("link", { name: "Help now" })).toHaveAttribute("href", "/help");
  });

  it("/help renders while signed out, with aria-current on the link", async () => {
    renderAt("/help", signedOut());
    expect(await screen.findByRole("heading", { level: 1, name: "Help now" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Help now" })).toHaveAttribute("aria-current", "page");
  });

  it("/help renders before consent", async () => {
    renderAt("/help");
    expect(await screen.findByRole("heading", { level: 1, name: "Help now" })).toBeInTheDocument();
    expect(screen.queryByText("Before we begin")).not.toBeInTheDocument();
  });
});

describe("shell: navigation", () => {
  it("lists named items and marks the active one with aria-current", async () => {
    withConsent();
    renderAt("/patterns");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    for (const name of ["Talk", "Check-in", "Patterns", "Trends", "What I remember", "Settings"]) {
      expect(Array.from(nav.querySelectorAll("a")).some((a) => a.textContent === name)).toBe(true);
    }
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent("Patterns");
  });

  it.each([
    ["/", "Talk"],
    ["/chat", "Talk"],
    ["/mood", "Check-in"],
    ["/dashboard", "Trends"],
    ["/nowhere", "Talk"],
  ])("%s lands on %s", async (path, label) => {
    withConsent();
    renderAt(path);
    const nav = await screen.findByRole("navigation", { name: "Main" });
    await waitFor(() =>
      expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent(label),
    );
  });
});

describe("shell: route focus", () => {
  it("sets the title, then focuses the h1 and updates the title after navigating", async () => {
    withConsent();
    renderAt("/talk");
    await screen.findByRole("heading", { level: 1, name: "Talk with MindMate" });
    await waitFor(() => expect(document.title).toBe("Talk with MindMate · MindMate"));
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();

    const nav = screen.getByRole("navigation", { name: "Main" });
    fireEvent.click(Array.from(nav.querySelectorAll("a")).find((a) => a.textContent === "Patterns")!);
    const h1 = await screen.findByRole("heading", { level: 1, name: "Patterns" });
    await waitFor(() => expect(h1).toHaveFocus());
    expect(document.title).toBe("Patterns · MindMate");
  });
});

describe("shell: developer notice", () => {
  const TEXT = "Developer mode: no sign-in, test data only. Not for real use.";

  it("shows in dev status", async () => {
    renderAt("/talk");
    expect(await screen.findByRole("note")).toHaveTextContent(TEXT);
  });

  it("does not show when signed in", async () => {
    withConsent();
    renderAt("/talk", signedIn());
    await screen.findByRole("navigation", { name: "Main" });
    expect(screen.queryByText(TEXT)).not.toBeInTheDocument();
  });
});
