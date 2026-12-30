import { describe, expect, it } from "vitest";

import type { ChatReply } from "../api/types";
import i18n from "../i18n";
import { explainReply } from "./explain";

function reply(over: Partial<ChatReply> = {}): ChatReply {
  return {
    reply: "x",
    language: "en",
    strategy: "reflect",
    emotion: null,
    confidence: 0.87,
    is_crisis: false,
    used_fallback: false,
    nuances: ["hopelessness"],
    insights: [],
    dialogue_act: null,
    ...over,
  };
}

const keys = (r: ChatReply) => explainReply(r).map((l) => l.key);
const FOOTER = "why.rules.footer";

describe("explainReply", () => {
  it.each([
    "discuss",
    "reflect",
    "summarize",
    "ask_one_question",
    "offer_guidance",
    "challenge_gently",
    "clarify",
  ])("gives one sentence for the known act %s", (act) => {
    expect(keys(reply({ strategy: "clarify", dialogue_act: act }))).toEqual([
      "why.strategy.clarify",
      `why.act.${act}`,
      FOOTER,
    ]);
  });

  it("skips an unknown act and an unknown strategy", () => {
    expect(keys(reply({ strategy: "mystery", dialogue_act: "made_up" }))).toEqual([FOOTER]);
  });

  it("gives nothing for a crisis reply", () => {
    expect(explainReply(reply({ is_crisis: true, strategy: "crisis" }))).toEqual([]);
  });

  it("shows the possible feeling only for reflect and support", () => {
    const line = explainReply(reply({ emotion: "fear_anxiety" })).find((l) => l.key === "why.feeling");
    expect(line?.params).toEqual({ feelingKey: "why.feelings.fear_anxiety" });
    expect(keys(reply({ strategy: "support", emotion: "joy" }))).toContain("why.feeling");
    expect(keys(reply({ strategy: "clarify", emotion: "sadness" }))).not.toContain("why.feeling");
    expect(keys(reply({ emotion: "not_a_label" }))).not.toContain("why.feeling");
  });

  it("with a template fallback gives only the fallback line and the footer", () => {
    expect(
      keys(reply({ used_fallback: true, dialogue_act: "discuss", emotion: "anger" })),
    ).toEqual(["why.fallback", FOOTER]);
  });

  it.each(["en", "roman_ur"])("writes plain words in %s: hedged, no raw label, no digits", async (lng) => {
    const t = i18n.getFixedT(lng);
    const lines = explainReply(reply({ emotion: "fear_anxiety", dialogue_act: "reflect" }));
    const text = lines
      .map((l) => t(l.key, { feeling: l.params ? t(l.params.feelingKey) : "" }))
      .join(" ");
    expect(text).toContain(lng === "en" ? "worried" : "pareshan");
    expect(text).toMatch(lng === "en" ? /guess, not a fact/ : /andaza/);
    expect(text).not.toMatch(/fear_anxiety|hopelessness/);
    expect(text).not.toMatch(/\d|%/);
  });
});
