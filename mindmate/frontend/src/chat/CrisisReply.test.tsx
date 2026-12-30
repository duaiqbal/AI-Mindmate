import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { ChatReply, CrisisResource } from "../api/types";
import i18n from "../i18n";
import { MotionProvider } from "../motion/MotionProvider";
import { CrisisReply } from "./CrisisReply";

const RESOURCE: CrisisResource = {
  id: "r1",
  name: "TEST RESOURCE",
  phone: "+0 000 000",
  url: "https://example.invalid/",
  notes: "TEST NOTE",
  country_code: null,
  language: null,
};

const MESSAGE = "  TEST  message\nline two <b>raw</b>  ";

function reply(over: Partial<ChatReply> = {}): ChatReply {
  return {
    reply: "OLD reply text",
    language: "en",
    strategy: "crisis",
    emotion: null,
    confidence: 1,
    is_crisis: true,
    used_fallback: false,
    nuances: [],
    insights: [],
    dialogue_act: null,
    crisis: { message: MESSAGE, resources: [RESOURCE] },
    ...over,
  };
}

function show(r: ChatReply) {
  return render(
    <MotionProvider>
      <MemoryRouter>
        <ul>
          <CrisisReply reply={r} />
        </ul>
      </MemoryRouter>
    </MotionProvider>,
  );
}

describe("CrisisReply", () => {
  it("shows crisis.message character for character", () => {
    const { container } = show(reply());
    const p = Array.from(container.querySelectorAll("p")).find((el) => el.textContent === MESSAGE);
    expect(p).toBeDefined();
  });

  it("falls back to reply when crisis is absent", () => {
    show(reply({ crisis: undefined }));
    expect(screen.getByText("OLD reply text")).toBeInTheDocument();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
  });

  it("renders one card per resource with tel: and external links", () => {
    const second = { ...RESOURCE, id: "r2", name: "TEST TWO", phone: null, url: null, notes: null };
    show(reply({ crisis: { message: MESSAGE, resources: [RESOURCE, second] } }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /\+0 000 000/ }).getAttribute("href")).toMatch(/^tel:/);
    expect(screen.getByRole("link", { name: /example\.invalid/ })).toHaveAttribute("href", "https://example.invalid/");
  });

  it("with no resources adds nothing but the label, message and Help now link", () => {
    const { container } = show(reply({ crisis: { message: "TEST MSG", resources: [] } }));
    expect(container.textContent).toBe("Support messageTEST MSGOpen Help now");
    expect(screen.getByRole("link", { name: "Open Help now" })).toHaveAttribute("href", "/help");
  });

  it("never shows an insight card or the Why panel", () => {
    show(
      reply({ insights: [{ key: "k", question: "INSIGHT QUESTION?", evidence: ["e1"] }] }),
    );
    expect(screen.queryByText("INSIGHT QUESTION?")).not.toBeInTheDocument();
    expect(screen.queryByText("Why this reply?")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("contains only the allowed text and no other digits", () => {
    const { container } = show(reply());
    const allowed = [
      i18n.t("crisis.label"),
      MESSAGE,
      RESOURCE.name,
      `${i18n.t("help.callPrefix")} ${RESOURCE.phone}`,
      RESOURCE.url,
      RESOURCE.notes,
      i18n.t("crisis.openHelp"),
    ].join("");
    expect(container.textContent).toBe(allowed);
    const given = [MESSAGE, RESOURCE.name, RESOURCE.phone, RESOURCE.url, RESOURCE.notes].join("");
    const digits = (s: string) => (s.match(/\d/g) ?? []).join("");
    expect(digits(container.textContent ?? "")).toBe(digits(given));
  });
});
