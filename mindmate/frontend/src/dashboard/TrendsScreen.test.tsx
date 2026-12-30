import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { MoodTrends } from "../api/types";
import i18n from "../i18n";
import { MotionProvider } from "../motion/MotionProvider";
import { TrendsScreen } from "./TrendsScreen";

const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(async () => {
  server.resetHandlers();
  await i18n.changeLanguage("en");
});
afterAll(() => server.close());

const BODY: MoodTrends = {
  window_days: 30,
  points: [
    { day: "2025-01-01", average_mood: 2.5, count: 2 },
    { day: "2025-01-02", average_mood: 4, count: 1 },
  ],
  trend: {
    label: "rising",
    n: 9,
    s: 21,
    z: 2.1234,
    p: 0.0357,
    sen_slope: 0.125,
    policy_version: "rules-v1",
    min_n: 7,
    alpha: 0.05,
    window_days: 30,
  },
};

function serve(body: MoodTrends) {
  server.use(http.get("*/v1/mood/trends", () => HttpResponse.json(body)));
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MotionProvider>
        <MemoryRouter>
          <TrendsScreen />
        </MemoryRouter>
      </MotionProvider>
    </QueryClientProvider>,
  );
}

describe("TrendsScreen", () => {
  it("shows the sentence, n, one h1 and a named chart region", async () => {
    serve(BODY);
    renderScreen();
    expect(
      await screen.findByText("Your check-ins show a gentle rise over your last 9 days with a check-in."),
    ).toBeInTheDocument();
    expect(screen.getByText("Days with a check-in: 9")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Trends");
    expect(await screen.findByRole("img", { name: /2 days with a check-in.*Latest: 4 on 2025-01-02/ }, { timeout: 15000 })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Daily averages" })).toBeInTheDocument();
  }, 20000);

  it("shows S, z, p and Sen's slope in the disclosure", async () => {
    serve(BODY);
    renderScreen();
    fireEvent.click(await screen.findByRole("button", { name: "How is this worked out?" }));
    expect(screen.getByText("S").nextElementSibling).toHaveTextContent("21");
    expect(screen.getByText("z").nextElementSibling).toHaveTextContent("2.12");
    expect(screen.getByText("p").nextElementSibling).toHaveTextContent("0.036");
    expect(screen.getByText(/Sen's slope/).nextElementSibling).toHaveTextContent("0.125");
    expect(screen.getByText(/higher value means a better mood/i)).toBeInTheDocument();
    expect(screen.getByText(/placeholders that are still being reviewed/)).toBeInTheDocument();
  });

  it("shows a loading status first", () => {
    server.use(http.get("*/v1/mood/trends", () => new Promise(() => {})));
    renderScreen();
    expect(screen.getByRole("status")).toHaveTextContent("Loading your check-ins…");
  });

  it("shows the empty state", async () => {
    serve({ window_days: 30, points: [] });
    renderScreen();
    expect(await screen.findByText("No check-ins in the last 30 days")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Check-in" })).toHaveAttribute("href", "/check-in");
  });

  it("shows the error and retries", async () => {
    server.use(http.get("*/v1/mood/trends", () => new HttpResponse(null, { status: 500 })));
    renderScreen();
    expect(await screen.findByRole("alert")).toHaveTextContent("Your trends didn't load.");
    serve(BODY);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/gentle rise/)).toBeInTheDocument();
  });
});
