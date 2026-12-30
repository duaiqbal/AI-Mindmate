import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../auth/context";
import i18n from "../i18n";
import { server } from "../mocks/server";
import { ChatScreen } from "./ChatScreen";
import { ChatSessionProvider, useChatSession } from "./session";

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

function auth(status: AuthContextValue["status"]): AuthContextValue {
  return {
    status,
    accessToken: null,
    signIn: async () => true,
    signUp: async () => ({ ok: true }) as never,
    signOut: async () => {},
  };
}

let sessionRef: ReturnType<typeof useChatSession> | null = null;
function Probe() {
  sessionRef = useChatSession();
  return null;
}

function Tree({ status, show }: { status: AuthContextValue["status"]; show: boolean }) {
  return (
    <AuthContext.Provider value={auth(status)}>
      <ChatSessionProvider>
        <Probe />
        {show && <ChatScreen />}
      </ChatSessionProvider>
    </AuthContext.Provider>
  );
}

function renderTree(qc: QueryClient, status: AuthContextValue["status"], show: boolean) {
  return <QueryClientProvider client={qc}><Tree status={status} show={show} /></QueryClientProvider>;
}

describe("ChatSessionProvider", () => {
  it("keeps turns and the draft when the screen unmounts and mounts again", async () => {
    server.use(
      http.post("*/v1/chat", () =>
        HttpResponse.json({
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
          conversation_id: "conv-9",
        }),
      ),
    );
    const qc = new QueryClient();
    const { rerender } = render(renderTree(qc, "dev", true));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "first" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("hello back");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "half written" } });

    rerender(renderTree(qc, "dev", false));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    rerender(renderTree(qc, "dev", true));

    expect(screen.getByText("first")).toBeInTheDocument();
    expect(screen.getByText("hello back")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("half written");
    expect(sessionRef?.conversationId).toBe("conv-9");
  });

  it("clears everything on sign-out and writes nothing to storage", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const qc = new QueryClient();
    const { rerender } = render(renderTree(qc, "signed-in", true));
    act(() => {
      sessionRef?.setDraft("secret draft");
      sessionRef?.setCorrection("a:sadness", "corrected");
    });
    expect(screen.getByRole("textbox")).toHaveValue("secret draft");

    rerender(renderTree(qc, "signed-out", true));
    await waitFor(() => expect(sessionRef?.draft).toBe(""));
    expect(sessionRef?.corrections).toEqual({});
    expect(sessionRef?.turns).toEqual([]);
    expect(sessionRef?.conversationId).toBeNull();
    expect(setItem).not.toHaveBeenCalled();
    expect(Object.keys(localStorage)).toEqual([]);
    setItem.mockRestore();
  });

  it("keeps the draft and removes the unsent turn after a failed send", async () => {
    server.use(http.post("*/v1/chat", () => new HttpResponse(null, { status: 500 })));
    render(renderTree(new QueryClient(), "dev", true));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "do not lose me" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("textbox")).toHaveValue("do not lose me");
    expect(sessionRef?.turns).toEqual([]);
  });

  it("sends corrected insight keys as dismissed_insights", async () => {
    const bodies: Array<{ dismissed_insights: string[] }> = [];
    server.use(
      http.post("*/v1/chat", async ({ request }) => {
        bodies.push((await request.json()) as (typeof bodies)[number]);
        return HttpResponse.json({
          reply: "ok",
          language: "en",
          strategy: "clarify",
          emotion: null,
          confidence: 0,
          is_crisis: false,
          used_fallback: false,
          nuances: [],
          insights: [],
          dialogue_act: null,
        });
      }),
    );
    render(renderTree(new QueryClient(), "dev", true));
    act(() => {
      sessionRef?.setCorrection("a:sadness", "corrected");
      sessionRef?.setCorrection("b:anger", "pending");
    });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "hi" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("ok");
    expect(bodies[0].dismissed_insights).toEqual(["a:sadness"]);
  });
});
