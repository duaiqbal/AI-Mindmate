import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { CRISIS_CACHE_KEY } from "../api/crisisCache";
import type { CrisisResource } from "../api/types";
import { AuthContext, type AuthContextValue, type AuthStatus } from "../auth/context";
import i18n from "../i18n";
import { server } from "../mocks/server";
import { HelpScreen } from "./HelpScreen";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage("en");
});

function resource(n: number, extra: Partial<CrisisResource> = {}): CrisisResource {
  return {
    id: `PLACEHOLDER-${n}`,
    name: `PLACEHOLDER name ${n}`,
    phone: "+0 000 000",
    url: `https://x.invalid/${n}`,
    notes: `PLACEHOLDER notes ${n}\nsecond line`,
    country_code: null,
    language: null,
    ...extra,
  };
}

function renderScreen(status: AuthStatus = "signed-out") {
  const auth: AuthContextValue = {
    status,
    accessToken: null,
    signIn: async () => false,
    signUp: async () => "error",
    signOut: async () => {},
  };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={auth}>
        <HelpScreen />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

function serve(resources: CrisisResource[]) {
  server.use(http.get("*/v1/crisis-resources", () => HttpResponse.json({ resources })));
}

describe("HelpScreen", () => {
  it("renders one h1, the provenance line and one card per resource in order, exactly as given", async () => {
    serve([resource(2), resource(1)]);
    renderScreen();
    expect(await screen.findByRole("heading", { level: 2, name: "PLACEHOLDER name 2" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Help now");
    expect(screen.getByText(/added by people on the MindMate team, not by the AI/)).toBeInTheDocument();

    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names).toEqual(["PLACEHOLDER name 2", "PLACEHOLDER name 1"]);

    const card = within(screen.getAllByRole("article")[0]);
    const call = card.getByRole("link", { name: "Call +0 000 000" });
    expect(call.getAttribute("href")?.startsWith("tel:+")).toBe(true);
    const web = card.getByRole("link", { name: "https://x.invalid/2" });
    expect(web).toHaveAttribute("href", "https://x.invalid/2");
    expect(web).toHaveAttribute("target", "_blank");
    expect(web).toHaveAttribute("rel", "noopener noreferrer");
    expect(card.getByText(/PLACEHOLDER notes 2/).textContent).toBe("PLACEHOLDER notes 2\nsecond line");
  });

  it("renders a javascript: URL as plain text and a phone without digits without a call link", async () => {
    serve([resource(1, { url: "javascript:alert(1)", phone: "ask at the desk" })]);
    renderScreen();
    await screen.findByRole("heading", { level: 2 });
    expect(screen.getByText("javascript:alert(1)").closest("a")).toBeNull();
    expect(screen.getByText("ask at the desk").closest("a")).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("renders signed out and shows cached rows immediately", () => {
    localStorage.setItem(
      CRISIS_CACHE_KEY,
      JSON.stringify({ savedAt: "2025-01-02T00:00:00Z", resources: [resource(7)] }),
    );
    server.use(http.get("*/v1/crisis-resources", () => new Promise(() => {})));
    renderScreen("signed-out");
    expect(screen.getByRole("heading", { level: 2, name: "PLACEHOLDER name 7" })).toBeInTheDocument();
  });

  it("empty list in production: only the heading, provenance and the empty line; no digits, no dev notice", async () => {
    serve([]);
    const { container } = renderScreen("signed-in");
    expect(await screen.findByText("No contacts are listed right now.")).toBeInTheDocument();
    expect(screen.queryByText(/Developer notice/)).not.toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(container.textContent ?? "").not.toMatch(/\d/);
    expect(container.textContent).toBe(
      "Help now" +
        "These contacts are added by people on the MindMate team, not by the AI." +
        "No contacts are listed right now.",
    );
  });

  it("empty list in dev status adds the developer notice", async () => {
    serve([]);
    renderScreen("dev");
    expect(await screen.findByRole("note")).toHaveTextContent(/Release is blocked until people add and check the contacts/);
  });

  it("failed load with no cache shows the error and Try again", async () => {
    server.use(http.get("*/v1/crisis-resources", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    expect(await screen.findByText("The contact list didn't load.", undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("failed load keeps showing the cached rows with the saved date", async () => {
    localStorage.setItem(
      CRISIS_CACHE_KEY,
      JSON.stringify({ savedAt: "2025-01-02T00:00:00Z", resources: [resource(7)] }),
    );
    server.use(http.get("*/v1/crisis-resources", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    expect(await screen.findByText(/Showing the list saved on this device on 2 Jan 2025/, undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "PLACEHOLDER name 7" })).toBeInTheDocument();
  });
});
