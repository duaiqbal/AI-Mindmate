import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { InsightDetail, InsightList } from "../api/types";
import i18n from "../i18n";
import { MotionProvider } from "../motion/MotionProvider";
import { PatternsScreen } from "./PatternsScreen";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(async () => {
  server.resetHandlers();
  await i18n.changeLanguage("en");
});
afterAll(() => server.close());

const Q1 = "Does work come up when you feel low?";
const Q2 = "Does sleep come up when you feel worried?";

function insight(key: string, question: string, snippet: string): InsightDetail {
  return {
    key,
    topic: key.split(":")[0],
    emotion: key.split(":")[1],
    question,
    pi: { primary: 0.71, jeffreys: 0.64 },
    n_topic_days: 5,
    evidence: [{ day: "2024-12-28", snippet }],
  } as InsightDetail;
}

const LIST: InsightList = {
  insights: [
    insight("work:sadness", Q1, "Work was a lot again today."),
    insight("sleep:fear_anxiety", Q2, "I barely slept last night."),
  ],
  policy_version: "rules-v1",
};

function serveList(list: InsightList = LIST) {
  server.use(http.get("*/v1/insights", () => HttpResponse.json(list)));
}

function serveCorrection(status: number) {
  server.use(
    http.post("*/v1/insights/:key/correction", () =>
      status === 200 ? HttpResponse.json({ key: "x" }) : HttpResponse.json({ detail: "no" }, { status }),
    ),
  );
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MotionProvider>
        <MemoryRouter>
          <PatternsScreen />
        </MemoryRouter>
      </MotionProvider>
    </QueryClientProvider>,
  );
}

const EMPTY_BODY = /Patterns appear only when the same topic and feeling come up together/;
const CONFIRM = "Thanks for telling me. MindMate won't suggest this again.";

describe("PatternsScreen", () => {
  it("shows a status message while loading", async () => {
    server.use(http.get("*/v1/insights", async () => new Promise(() => {})));
    renderScreen();
    expect(screen.getByRole("status")).toHaveTextContent("Looking through your notes…");
    expect(screen.getByRole("heading", { level: 1, name: "Patterns" })).toBeInTheDocument();
  });

  it("explains the empty state when there are no insights", async () => {
    serveList({ insights: [], policy_version: "rules-v1" });
    renderScreen();
    expect(await screen.findByText("Nothing to show yet")).toBeInTheDocument();
    expect(screen.getByText(EMPTY_BODY)).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("shows the unavailable text when the policy version is unavailable", async () => {
    serveList({ insights: [], policy_version: "unavailable" });
    renderScreen();
    expect(await screen.findByText("Patterns can't be worked out right now.")).toBeInTheDocument();
    expect(screen.queryByText("Nothing to show yet")).toBeNull();
  });

  it("shows an error with a retry that refetches", async () => {
    let fail = true;
    server.use(
      http.get("*/v1/insights", () => (fail ? HttpResponse.json({ detail: "x" }, { status: 500 }) : HttpResponse.json(LIST))),
    );
    renderScreen();
    expect(await screen.findByText("Patterns didn't load.", undefined, { timeout: 5000 })).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("article", { name: Q1 })).toBeInTheDocument();
    expect(screen.queryByText("Patterns didn't load.")).toBeNull();
  });

  it("renders one article per insight with an h2 and a count, under exactly one h1", async () => {
    serveList();
    renderScreen();
    expect(await screen.findByRole("article", { name: Q1 })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 2, name: Q1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: Q2 })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText("Questions shown: 2")).toBeInTheDocument();
    expect(screen.queryByText("Nothing to show yet")).toBeNull();
  });

  it("keeps the confirmation focused and the other card in place after a correction", async () => {
    serveList();
    serveCorrection(200);
    renderScreen();
    const first = await screen.findByRole("article", { name: Q1 });
    fireEvent.click(within(first).getByRole("button", { name: "That's not right" }));
    const confirmation = await screen.findByText(CONFIRM);
    expect(confirmation).toHaveFocus();
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(1));
    expect(screen.getByRole("article", { name: Q2 })).toBeInTheDocument();
    // survives the refetch that follows the correction
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.getByText(CONFIRM)).toBeInTheDocument();
    expect(screen.queryByText("Nothing to show yet")).toBeNull();
  });

  it("brings the card back in place with its error when saving fails", async () => {
    serveList();
    serveCorrection(422);
    renderScreen();
    const first = await screen.findByRole("article", { name: Q1 });
    fireEvent.click(within(first).getByRole("button", { name: "That's not right" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Please try again.");
    const articles = screen.getAllByRole("article");
    expect(articles).toHaveLength(2);
    expect(articles[0]).toHaveAccessibleName(Q1);
    expect(screen.queryByText(CONFIRM)).toBeNull();
  });

  it("shows the empty text below the confirmations once every card is corrected", async () => {
    const single: InsightList = { insights: [LIST.insights[0]], policy_version: "rules-v1" };
    serveList(single);
    serveCorrection(200);
    // after the correction the server has nothing left
    renderScreen();
    const only = await screen.findByRole("article", { name: Q1 });
    server.use(http.get("*/v1/insights", () => HttpResponse.json({ insights: [], policy_version: "rules-v1" })));
    fireEvent.click(within(only).getByRole("button", { name: "That's not right" }));
    expect(await screen.findByText(CONFIRM)).toBeInTheDocument();
    expect(await screen.findByText("Nothing to show yet")).toBeInTheDocument();
    expect(screen.getByText(CONFIRM)).toBeInTheDocument();
    expect(screen.queryByText(/Questions shown/)).toBeNull();
  });

  it("shows no percent sign and no condition words in English or Roman Urdu", async () => {
    const denylist = readFileSync(
      resolve(process.cwd(), "..", "backend", "tests", "fixtures", "condition_denylist.txt"),
      "utf8",
    )
      .split(/\r?\n/)
      .map((l) => l.trim().toLowerCase())
      .filter((l) => l && !l.startsWith("#"));
    expect(denylist.length).toBeGreaterThan(10);
    for (const lng of ["en", "roman_ur"]) {
      for (const list of [LIST, { insights: [], policy_version: "rules-v1" }]) {
        await i18n.changeLanguage(lng);
        serveList(list);
        const { container, unmount } = renderScreen();
        await waitFor(() => expect(container.querySelector("h2")).not.toBeNull());
        const text = (container.textContent ?? "").toLowerCase();
        expect(text.length).toBeGreaterThan(50);
        expect(text).not.toContain("%");
        for (const term of denylist) {
          expect(text, `${lng}: ${term}`).not.toMatch(new RegExp(`\\b${term.replace(/\s+/g, "\\s+")}\\b`));
        }
        unmount();
      }
    }
  });
});
