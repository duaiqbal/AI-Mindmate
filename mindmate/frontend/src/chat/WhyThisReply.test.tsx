import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

import type { ChatReply } from "../api/types";
import i18n from "../i18n";
import { MotionProvider } from "../motion/MotionProvider";
import { WhyThisReply } from "./WhyThisReply";

function reply(over: Partial<ChatReply> = {}): ChatReply {
  return {
    reply: "x",
    language: "en",
    strategy: "reflect",
    emotion: "fear_anxiety",
    confidence: 0.87,
    is_crisis: false,
    used_fallback: false,
    nuances: ["hopelessness"],
    insights: [],
    dialogue_act: "reflect",
    ...over,
  };
}

function renderWhy(r: ChatReply) {
  return render(
    <MotionProvider>
      <WhyThisReply reply={r} />
    </MotionProvider>,
  );
}

const denylist = readFileSync(
  resolve(__dirname, "../../../backend/tests/fixtures/condition_denylist.txt"),
  "utf-8",
)
  .split(/\r?\n/)
  .map((l) => l.trim().toLowerCase())
  .filter((l) => l && !l.startsWith("#"));

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

describe("WhyThisReply", () => {
  it("is collapsed by default and toggles", () => {
    renderWhy(reply());
    const button = screen.getByRole("button", { name: "Why this reply?" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/Possible feeling/)).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Possible feeling: worried\. This is a guess/)).toBeInTheDocument();
    fireEvent.click(button);
    expect(screen.queryByText(/Possible feeling/)).not.toBeInTheDocument();
  });

  it("renders nothing for a crisis reply", () => {
    const { container } = renderWhy(reply({ is_crisis: true, strategy: "crisis" }));
    expect(container).toBeEmptyDOMElement();
  });

  it.each(["en", "roman_ur"])(
    "shows no %, no digits, no raw label and no condition word in %s",
    async (lng) => {
      await i18n.changeLanguage(lng);
      const { container } = renderWhy(reply());
      fireEvent.click(screen.getByRole("button"));
      const panel = screen.getByRole("region");
      const text = panel.textContent ?? "";
      expect(text).not.toMatch(/%|\d/);
      expect(text).not.toMatch(/fear_anxiety|hopelessness|0\.87/);
      // The footer names what MindMate never does (a "rules" key), so it is left out of the word check.
      const withoutFooter = Array.from(panel.querySelectorAll("li"))
        .map((li) => li.textContent ?? "")
        .filter((s) => s !== i18n.t("why.rules.footer"))
        .join(" ")
        .toLowerCase();
      for (const term of denylist) {
        expect(withoutFooter).not.toMatch(new RegExp(`\\b${term}\\b`));
      }
      expect(container.textContent).not.toMatch(/%/);
    },
  );
});
