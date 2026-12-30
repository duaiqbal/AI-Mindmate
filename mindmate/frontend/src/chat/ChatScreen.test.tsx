import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "../i18n";
import { server } from "../mocks/server";
import { MotionProvider } from "../motion/MotionProvider";
import { RouteFocus } from "../shell/RouteFocus";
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
          <MemoryRouter>
            <ChatScreen />
          </MemoryRouter>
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
            { status: 429, headers: { "Retry-After": "1" } },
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
    expect(alert).toHaveTextContent("about 1 seconds");
    expect(alert).not.toHaveTextContent("could not reach MindMate");
    expect(screen.getByRole("textbox")).toHaveValue("please answer");
    // Send and Try again stay off until Retry-After has passed.
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled(), {
      timeout: 3000,
    });
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    expect(screen.getByText("You can send again now.")).toBeInTheDocument();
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

  describe("states", () => {
    it("has a visually hidden h1 that RouteFocus focuses after navigating to Talk", async () => {
      server.use(openerHandler(null));
      const qc = new QueryClient();
      render(
        <QueryClientProvider client={qc}>
          <MotionProvider>
            <ChatSessionProvider>
              <MemoryRouter initialEntries={["/other"]}>
                <main id="main">
                  <Routes>
                    <Route path="/other" element={<Link to="/talk">go</Link>} />
                    <Route path="/talk" element={<ChatScreen />} />
                  </Routes>
                </main>
                <RouteFocus stateKey="app" />
              </MemoryRouter>
            </ChatSessionProvider>
          </MotionProvider>
        </QueryClientProvider>,
      );
      fireEvent.click(screen.getByRole("link", { name: "go" }));
      const h1 = await screen.findByRole("heading", { level: 1, name: "Talk with MindMate" });
      expect(h1).toHaveClass("sr-only");
      await waitFor(() => expect(h1).toHaveFocus());
    });

    it("disables Send while offline, shows the notice, keeps the draft, and re-enables when online", async () => {
      server.use(openerHandler(null));
      renderChat();
      await screen.findByText(/Start with anything/);
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "still here" } });
      const sendBtn = screen.getByRole("button", { name: "Send" });
      expect(sendBtn).toBeEnabled();

      const online = vi.spyOn(window.navigator, "onLine", "get");
      online.mockReturnValue(false);
      act(() => {
        window.dispatchEvent(new Event("offline"));
      });
      expect(await screen.findByText(/You're offline/)).toBeInTheDocument();
      expect(sendBtn).toBeDisabled();
      expect(screen.getByRole("textbox")).toHaveValue("still here");

      online.mockReturnValue(true);
      act(() => {
        window.dispatchEvent(new Event("online"));
      });
      await waitFor(() => expect(sendBtn).toBeEnabled());
      expect(screen.queryByText(/You're offline/)).not.toBeInTheDocument();
      online.mockRestore();
    });
  });

  describe("insight cards", () => {
    const INSIGHT = {
      key: "work|worry",
      question: "Does Sunday evening bring the worry back?",
      evidence: ["I dread the week ahead"],
    };

    function insightReply(text: string, extra: Record<string, unknown> = {}) {
      return { ...chatReply(text, "reflect"), insights: [INSIGHT], ...extra };
    }

    async function sendOne(text: string) {
      fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    }

    it("shows the card after the reply with the user's quoted words", async () => {
      server.use(openerHandler(null), http.post("*/v1/chat", () => HttpResponse.json(insightReply("reply one"))));
      renderChat();
      await screen.findByText(/Start with anything/);
      await sendOne("hello");
      const reply = (await screen.findByText("reply one")).closest("li") as HTMLElement;
      const card = await within(reply).findByRole("article", { name: INSIGHT.question });
      expect(within(card).getByText("I dread the week ahead")).toBeInTheDocument();
      expect(within(card).getByRole("button", { name: "That's not right" })).toBeInTheDocument();
      expect(
        reply.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_CONTAINED_BY,
      ).toBeTruthy();
    });

    it("shows no card on a crisis reply even if insights are present", async () => {
      server.use(
        openerHandler(null),
        http.post("*/v1/chat", () => HttpResponse.json(insightReply("crisis text", { is_crisis: true }))),
      );
      renderChat();
      await screen.findByText(/Start with anything/);
      await sendOne("hello");
      await screen.findByText("crisis text");
      expect(screen.queryByRole("article")).not.toBeInTheDocument();
      expect(screen.queryByText(INSIGHT.question)).not.toBeInTheDocument();
    });

    it("replaces every card with that key, moves focus to the first confirmation, and sends the key as dismissed", async () => {
      const bodies: Array<{ dismissed_insights?: string[] }> = [];
      let corrections = 0;
      server.use(
        openerHandler(null),
        http.post("*/v1/chat", async ({ request }) => {
          bodies.push((await request.json()) as (typeof bodies)[number]);
          return HttpResponse.json(insightReply(`reply ${bodies.length}`));
        }),
        http.post("*/v1/insights/:key/correction", ({ params }) => {
          corrections += 1;
          return HttpResponse.json({ key: decodeURIComponent(String(params.key)), status: "rejected" });
        }),
      );
      renderChat();
      await screen.findByText(/Start with anything/);
      await sendOne("one");
      await screen.findByText("reply 1");
      await sendOne("two");
      await screen.findByText("reply 2");
      const buttons = await screen.findAllByRole("button", { name: "That's not right" });
      expect(buttons).toHaveLength(2);

      fireEvent.click(buttons[1]);
      await waitFor(() => expect(screen.queryByRole("article")).not.toBeInTheDocument());
      const lines = await screen.findAllByText(/won't suggest this again/);
      expect(lines).toHaveLength(2);
      await waitFor(() => expect(lines[0]).toHaveFocus());
      expect(corrections).toBe(1);

      await sendOne("three");
      await screen.findByText("reply 3");
      expect(bodies[2].dismissed_insights).toEqual([INSIGHT.key]);
    });

    it("keeps the card with its error when the correction fails", async () => {
      server.use(
        openerHandler(null),
        http.post("*/v1/chat", () => HttpResponse.json(insightReply("reply one"))),
        http.post("*/v1/insights/:key/correction", () => new HttpResponse(null, { status: 500 })),
      );
      renderChat();
      await screen.findByText(/Start with anything/);
      await sendOne("hello");
      fireEvent.click(await screen.findByRole("button", { name: "That's not right" }));
      expect(await screen.findByText(/That didn't save/)).toBeInTheDocument();
      expect(screen.getByRole("article", { name: INSIGHT.question })).toBeInTheDocument();
      expect(screen.queryByText(/won't suggest this again/)).not.toBeInTheDocument();
    });
  });});
