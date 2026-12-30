import { describe, expect, it } from "vitest";

import { safeWebUrl, telHref } from "./links";

const FAKE = "+0 000 000";

describe("telHref", () => {
  it("keeps a leading plus and the digits, drops spaces and punctuation", () => {
    expect(telHref(FAKE)).toBe("tel:" + "+" + FAKE.replace(/\D/g, ""));
    expect(telHref("0 0-0 (0)")?.startsWith("tel:+")).toBe(false);
    expect(telHref("0 0-0 (0)")).toBe("tel:" + "0000");
  });

  it("returns null when the phone has no digit", () => {
    expect(telHref("ask at the front desk")).toBeNull();
    expect(telHref("")).toBeNull();
  });
});

describe("safeWebUrl", () => {
  it("accepts absolute http and https URLs and returns them as given", () => {
    expect(safeWebUrl("https://x.invalid/a?b=c")).toBe("https://x.invalid/a?b=c");
    expect(safeWebUrl("http://x.invalid")).toBe("http://x.invalid");
  });

  it("rejects javascript:, data:, mailto:, relative and unparsable values", () => {
    for (const bad of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " javascript:alert(1)",
      "data:text/html,x",
      "mailto:a@x.invalid",
      "ftp://x.invalid",
      "/relative/path",
      "x.invalid",
      "",
    ]) {
      expect(safeWebUrl(bad), bad).toBeNull();
    }
  });
});
