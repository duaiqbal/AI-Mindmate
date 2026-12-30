import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { MotionProvider } from "../motion/MotionProvider";
import { InsightCard } from "./InsightCard";
import { toCardData } from "./toCardData";
import type { ChatInsight, InsightDetail } from "../api/types";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(async () => {
  server.resetHandlers();
  await i18n.changeLanguage("en");
});
afterAll(() => server.close());

const QUESTION = "Does work come up when you feel low?";

const detail: InsightDetail = {
  key: "work:sadness",
  topic: "work",
  emotion: "sadness",
  question: QUESTION,
  pi: { primary: 0.71, jeffreys: 0.64 },
  n_topic_days: 5,
  evidence: [
    { day: "2024-12-28", snippet: "Work was a lot again today." },
    { day: "2024-12-30", snippet: "I dread the Monday meeting." },
  ],
};
const chat: ChatInsight = { key: "work:sadness", question: QUESTION, evidence: ["Work was a lot again today."] };

function renderCard(data = toCardData(detail)!, policyVersion: string | undefined = "rules-v1", asHeading = true) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MotionProvider>
        <InsightCard data={data} policyVersion={policyVersion} asHeading={asHeading} />
      </MotionProvider>
    </QueryClientProvider>,
  );
}

function serveCorrection(status: number) {
  server.use(
    http.post("*/v1/insights/:key/correction", () =>
      status === 200 ? HttpResponse.json({ key: detail.key }) : HttpResponse.json({ detail: "no" }, { status }),
    ),
  );
}

describe("toCardData", () => {
  it("normalises both shapes and drops insights without question or evidence", () => {
    expect(toCardData(detail)?.days).toBe(5);
    expect(toCardData(chat)).toMatchObject({ days: undefined, evidence: [{ snippet: "Work was a lot again today." }] });
    expect(toCardData({ ...chat, question: "  " })).toBeNull();
    expect(toCardData({ ...chat, evidence: [] })).toBeNull();
  });
});

describe("InsightCard", () => {
  it("is an article named by the question, with the label and the question text", () => {
    renderCard();
    const article = screen.getByRole("article", { name: QUESTION });
    expect(article).toBeInTheDocument();
    expect(screen.getByText("A question, not a conclusion")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: QUESTION })).toHaveClass("font-serif");
  });

  it("shows evidence as quotes with dates in time elements and the basis line", () => {
    const { container } = renderCard();
    expect(screen.getByText("Based on what you wrote on 5 different days")).toBeInTheDocument();
    expect(container.querySelectorAll("blockquote")).toHaveLength(2);
    const times = container.querySelectorAll("time");
    expect(times[0]).toHaveAttribute("datetime", "2024-12-28");
    expect(times[0].textContent).toBe("28 Dec");
    expect(screen.getByText("I dread the Monday meeting.")).toBeInTheDocument();
  });

  it("renders a chat-shape insight without days using the earlier line and no panel", () => {
    const { container } = renderCard(toCardData(chat)!, undefined, false);
    expect(screen.getByText("Based on things you wrote earlier")).toBeInTheDocument();
    expect(container.querySelector("time")).toBeNull();
    expect(screen.queryByRole("button", { name: "How was this worked out?" })).toBeNull();
    expect(container.querySelector("h2")).toBeNull();
  });

  it("hides the panel when the policy version is unavailable", () => {
    renderCard(toCardData(detail)!, "unavailable");
    expect(screen.queryByRole("button", { name: "How was this worked out?" })).toBeNull();
  });

  it("keeps scores inside the disclosure, with two decimals and the policy version", async () => {
    const { container } = renderCard();
    expect(container.textContent).not.toContain("0.71");
    const toggle = screen.getByRole("button", { name: "How was this worked out?" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/0\.71, and 0\.64/)).toBeInTheDocument();
    expect(screen.getByText(/Rules: rules-v1\./)).toBeInTheDocument();
    expect(screen.getByText(/placeholders that are still being reviewed/)).toBeInTheDocument();
    expect(screen.getByText(/doesn't mean one causes the other/)).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(container.textContent).not.toContain("0.71");
  });

  it("replaces the card with a focused, announced confirmation after a correction", async () => {
    serveCorrection(200);
    const { container } = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "That's not right" }));
    const confirmation = await screen.findByText("Thanks for telling me. MindMate won't suggest this again.");
    expect(confirmation).toHaveFocus();
    expect(confirmation.closest("[aria-live='polite']")).not.toBeNull();
    await waitFor(() => expect(screen.queryByRole("article")).toBeNull());
    expect(container.querySelector("button[data-insight-reject]")).toBeNull();
  });

  it("brings the card back with an alert and focus on the button when saving fails", async () => {
    serveCorrection(422);
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "That's not right" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Please try again.");
    await waitFor(() => expect(screen.getByRole("button", { name: "That's not right" })).toHaveFocus());
    expect(screen.queryByText(/Thanks for telling me/)).toBeNull();
    expect(screen.getByRole("article", { name: QUESTION })).toBeInTheDocument();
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
      await i18n.changeLanguage(lng);
      const { container, unmount } = renderCard();
      fireEvent.click(container.querySelector("button[aria-expanded]")!);
      const text = (container.textContent ?? "").toLowerCase();
      expect(text).not.toContain("%");
      expect(text).toContain("0.71");
      for (const term of denylist) {
        expect(text, `${lng}: ${term}`).not.toMatch(new RegExp(`\\b${term.replace(/\s+/g, "\\s+")}\\b`));
      }
      unmount();
    }
  });
});
