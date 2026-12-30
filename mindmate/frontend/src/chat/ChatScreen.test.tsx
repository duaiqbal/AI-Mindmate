import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import i18n from "../i18n";
import { server } from "../mocks/server";
import { MotionProvider } from "../motion/MotionProvider";
import { ChatScreen } from "./ChatScreen";
import { ChatSessionProvider } from "./session";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(async () => {
  await i18n.changeLanguage("en");
});

const OPENER = "Which subject have you been thinking about lately?";

function openerHandler(opener: string | null) {
  return http.post("*/v1/chat/opener", () =>
    HttpResponse.json({
      opener,
      language: "en",
      seeds_version: "t",
      source: opener ? "seed" : "none",
    }),
  );
}

function chatReply(reply: string, dialogue_act: string | null) {
  return {
    reply,
    language: "en",
    strategy: "clarify",
    emotion: null,
    confidence: 0,
    is_crisis: false,
    used_fallback: false,
    nuances: [],
    insights: [],
    dialogue_act,
  };
}

function renderChat() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <MotionProvider>
        <ChatSessionProvider>
          <ChatScreen />
        </ChatSessionProvider>
      </MotionProvider>
    </QueryClientProvider>,
  );
}

describe("ChatScreen", () => {
  it("renders user and assistant messages with times, a named log and Why this reply? on replies only", async () => {
    server.use(
      openerHandler(OPENER),
      http.post("*/v1/chat", () =>
        HttpResponse.json({ ...chatReply("a reply", "discuss"), strategy: "support" }),
      ),
    );
    const { container } = renderChat();
    await screen.findByText(OPENER);
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(log).toHaveAttribute("aria-live", "polite");
    // The opener has no time and no explanation.
    expect(screen.queryByRole("button", { name: "Why this reply?" })).not.toBeInTheDocument();
    expect(container.querySelectorAll("time")).toHaveLength(0);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "my words" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("a reply");

    const mine = screen.getByText("my words").closest("li") as HTMLElement;
    const theirs = screen.getByText("a reply").closest("li") as HTMLElement;
    expect(mine.querySelector("time")).not.toBeNull();
    expect(theirs.querySelector("time")).not.toBeNull();
    expect(mine).toHaveTextContent(/^You, .*:/);
    expect(theirs).toHaveTextContent(/MindMate, .*:/);
    expect(mine.querySelector("p")).toHaveClass("whitespace-pre-wrap", "break-words");
    expect(screen.getAllByRole("button", { name: "Why this reply?" })).toHaveLength(1);
    expect(theirs.querySelector("button")).toHaveAttribute("aria-expanded", "false");
    expect(container.innerHTML).not.toMatch(/\bbg-surface\b|\bborder-sand\b|\btext-accent\b/);
  });

  it("shows the thinking status while a reply is pending", async () => {
    server.use(
      openerHandler(null),
      http.post("*/v1/chat", async () => {
        await new Promise((r) => setTimeout(r, 150));
        return HttpResponse.json(chatReply("late", null));
      }),
    );
    renderChat();
    await screen.findByText(/Start with anything/);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "hi" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("status")).toHaveTextContent("MindMate is thinking…");
    await screen.findByText("late");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the opener as the first assistant message", async () => {
    server.use(openerHandler(OPENER));
    renderChat();
    expect(await screen.findByText(OPENER)).toBeInTheDocument();
  });

  it("shows a neutral empty state when the opener is null", async () => {
    server.use(openerHandler(null));
    renderChat();
    expect(
      await screen.findByText(/Start with anything on your mind/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/feeling/i)).not.toBeInTheDocument();
  });

  it("uses the neutral placeholder and never asks 'How are you feeling?'", async () => {
    server.use(openerHandler(null));
    const { container } = renderChat();
    await screen.findByText(/Start with anything/);
    expect(screen.getByPlaceholderText("Write a message…")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("How are you feeling?");
  });

  it("sends prior turns, with the previous dialogue_act on assistant turns", async () => {
    const bodies: Array<{ message: string; history: unknown[] }> = [];
    const acts = ["discuss", "reflect"];
    server.use(
      openerHandler(OPENER),
      http.post("*/v1/chat", async ({ request }) => {
        bodies.push((await request.json()) as (typeof bodies)[number]);
        return HttpResponse.json(
          chatReply(`reply ${bodies.length}`, acts[bodies.length - 1]),
        );
      }),
    );
    renderChat();
    await screen.findByText(OPENER);
    const box = screen.getByRole("textbox");

    fireEvent.change(box, { target: { value: "first message" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("reply 1");
    expect(bodies[0].message).toBe("first message");
    expect(bodies[0].history).toEqual([
      { text: OPENER, role: "assistant", act: null },
    ]);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "second message" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("reply 2");
    expect(bodies[1].history).toEqual([
      { text: OPENER, role: "assistant", act: null },
      { text: "first message", role: "user" },
      { text: "reply 1", role: "assistant", act: "discuss" },
    ]);
  });

  it("shows an error bubble on failure and retries the same message", async () => {
    const bodies: Array<{ message: string; history: unknown[] }> = [];
    let calls = 0;
    server.use(
      openerHandler(null),
      http.post("*/v1/chat", async ({ request }) => {
        bodies.push((await request.json()) as (typeof bodies)[number]);
        calls += 1;
        if (calls === 1) return new HttpResponse(null, { status: 500 });
        return HttpResponse.json(chatReply("recovered", "discuss"));
      }),
    );
    renderChat();
    await screen.findByText(/Start with anything/);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "hello there" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "I could not reach MindMate right now",
    );
    expect(screen.getByRole("textbox")).toHaveValue("hello there");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("recovered")).toBeInTheDocument();
    expect(bodies[1]).toEqual(bodies[0]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends conversation_id on the second message after the first reply returned one", async () => {
    const bodies: Array<{ conversation_id?: string }> = [];
    server.use(
      openerHandler(null),
      http.post("*/v1/chat", async ({ request }) => {
        bodies.push((await request.json()) as (typeof bodies)[number]);
        return HttpResponse.json({
          ...chatReply(`reply ${bodies.length}`, null),
          conversation_id: "conv-1",
        });
      }),
    );
    renderChat();
    await screen.findByText(/Start with anything/);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "one" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("reply 1");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "two" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("reply 2");
    expect(bodies[0].conversation_id).toBeUndefined();
    expect(bodies[1].conversation_id).toBe("conv-1");
  });

  it("shows the rate-limit message on 429, keeps the text, and allows Try again", async () => {
    let calls = 0;
    server.use(
      openerHandler(null),
      http.post("*/v1/chat", () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { detail: "rate_limited" },
            { status: 429, headers: { "Retry-After": "12" } },
          );
        }
        return HttpResponse.json(chatReply("back again", null));
      }),
    );
    renderChat();
    await screen.findByText(/Start with anything/);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "please answer" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("about 12 seconds");
    expect(alert).not.toHaveTextContent("could not reach MindMate");
    expect(screen.getByRole("textbox")).toHaveValue("please answer");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("back again")).toBeInTheDocument();
  });

  it("Enter sends, Shift+Enter does not, and send is disabled when empty", async () => {
    let posts = 0;
    server.use(
      openerHandler(null),
      http.post("*/v1/chat", () => {
        posts += 1;
        return HttpResponse.json(chatReply("ok", null));
      }),
    );
    renderChat();
    await screen.findByText(/Start with anything/);
    const box = screen.getByRole("textbox");
    const sendBtn = screen.getByRole("button", { name: "Send" });
    expect(sendBtn).toBeDisabled();

    fireEvent.change(box, { target: { value: "hi" } });
    expect(sendBtn).toBeEnabled();
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(posts).toBe(0);

    fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("ok");
    expect(posts).toBe(1);
    await waitFor(() => expect(box).toHaveValue(""));
  });
});
