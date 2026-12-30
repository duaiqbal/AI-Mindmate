import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import AppShell from "../AppShell";
import i18n from "../i18n";
import { server } from "../mocks/server";
import { AuthProvider } from "./AuthProvider";
import type { AuthClientLike } from "./context";
import { createFakeAuthClient } from "./testing";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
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

const CONSENT = {
  id: "c1",
  consent_type: "data_processing",
  granted_at: "2025-01-01T00:00:00Z",
  revoked_at: null,
};

function renderApp(client: AuthClientLike | null) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={client}>
        <MemoryRouter initialEntries={["/"]}>
          <AppShell />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const CHAT_REPLY = {
  reply: "hello back",
  language: "en",
  strategy: "clarify",
  emotion: null,
  confidence: 0,
  is_crisis: false,
  used_fallback: false,
  nuances: [],
  insights: [],
  dialogue_act: null,
};

async function sendChat(text: string) {
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

describe("auth and consent flow", () => {
  it("shows the login screen and makes no data request when signed out", async () => {
    let dataCalls = 0;
    server.use(
      http.get("*/v1/consent", () => {
        dataCalls += 1;
        return HttpResponse.json([]);
      }),
    );
    const { client } = createFakeAuthClient(null);
    renderApp(client);
    expect(await screen.findByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText("Before we begin")).not.toBeInTheDocument();
    expect(dataCalls).toBe(0);
  });

  it("signs in from the login screen and shows a generic error on failure", async () => {
    server.use(http.get("*/v1/consent", () => HttpResponse.json([CONSENT])));
    const { client } = createFakeAuthClient(null);
    renderApp(client);
    fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn't sign you in.");
    expect(alert).not.toHaveTextContent("wrong-password");
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A quiet place to think things through");
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "right-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("sends the bearer token on consent and chat requests", async () => {
    const seen: Record<string, string | null> = {};
    server.use(
      http.get("*/v1/consent", ({ request }) => {
        seen.consent = request.headers.get("Authorization");
        return HttpResponse.json([CONSENT]);
      }),
      http.post("*/v1/chat", ({ request }) => {
        seen.chat = request.headers.get("Authorization");
        return HttpResponse.json(CHAT_REPLY);
      }),
    );
    const { client } = createFakeAuthClient({ access_token: "fake-token" });
    renderApp(client);
    await sendChat("hi");
    await screen.findByText("hello back");
    expect(seen.consent).toBe("Bearer fake-token");
    expect(seen.chat).toBe("Bearer fake-token");
  });

  it("shows consent when none exists and posts it exactly once", async () => {
    const posts: unknown[] = [];
    server.use(
      http.get("*/v1/consent", () => HttpResponse.json([])),
      http.post("*/v1/consent", async ({ request }) => {
        posts.push(await request.json());
        return HttpResponse.json(CONSENT, { status: 201 });
      }),
    );
    const { client } = createFakeAuthClient({ access_token: "fake-token" });
    renderApp(client);
    const agree = await screen.findByRole("button", { name: "I understand and agree" });
    fireEvent.click(agree);
    fireEvent.click(agree);
    expect(await screen.findByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(posts).toEqual([{ consent_type: "data_processing" }]);
  });

  it("skips the consent screen when a valid consent exists", async () => {
    let posts = 0;
    server.use(
      http.get("*/v1/consent", () => HttpResponse.json([CONSENT])),
      http.post("*/v1/consent", () => {
        posts += 1;
        return HttpResponse.json(CONSENT, { status: 201 });
      }),
    );
    const { client } = createFakeAuthClient({ access_token: "fake-token" });
    renderApp(client);
    expect(await screen.findByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.queryByText("Before we begin")).not.toBeInTheDocument();
    expect(posts).toBe(0);
  });

  it("returns to the login screen on a 401", async () => {
    server.use(
      http.get("*/v1/consent", () => HttpResponse.json({ detail: "invalid_token" }, { status: 401 })),
    );
    const { client, calls } = createFakeAuthClient({ access_token: "expired" });
    renderApp(client);
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(calls.signOut).toBe(1);
  });

  it("returns to the consent screen on a 403 consent_required", async () => {
    server.use(
      http.get("*/v1/consent", () => HttpResponse.json([CONSENT])),
      http.post("*/v1/chat", () =>
        HttpResponse.json({ detail: "consent_required" }, { status: 403 }),
      ),
    );
    const { client } = createFakeAuthClient({ access_token: "fake-token" });
    renderApp(client);
    await sendChat("hi");
    expect(await screen.findByText("Before we begin")).toBeInTheDocument();
  });

  it("logs out from the header", async () => {
    server.use(http.get("*/v1/consent", () => HttpResponse.json([CONSENT])));
    const { client } = createFakeAuthClient({ access_token: "fake-token" });
    renderApp(client);
    fireEvent.click(await screen.findByRole("button", { name: "Log out" }));
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
  });

  it("dev mode: no login, banner visible, no Authorization header", async () => {
    const seen: Array<string | null> = [];
    server.use(
      http.get("*/v1/consent", ({ request }) => {
        seen.push(request.headers.get("Authorization"));
        return HttpResponse.json([CONSENT]);
      }),
      http.post("*/v1/chat", ({ request }) => {
        seen.push(request.headers.get("Authorization"));
        return HttpResponse.json(CHAT_REPLY);
      }),
    );
    renderApp(null);
    expect(screen.getByText("Developer mode: no sign-in, test data only. Not for real use.")).toBeInTheDocument();
    await sendChat("hi");
    await screen.findByText("hello back");
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
    await waitFor(() => expect(seen).toEqual([null, null]));
  });
});
