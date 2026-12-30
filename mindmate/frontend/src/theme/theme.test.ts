import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readLanguage, LANGUAGE_STORAGE_KEY } from "../i18n/language";
import { applyTheme, readThemePreference, resolveTheme, writeThemePreference } from "./theme";
import { useTheme } from "./useTheme";
import { useThemeTokens } from "./useThemeTokens";

type Listener = (e: { matches: boolean }) => void;

function mockMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<Listener>();
  window.matchMedia = vi.fn().mockImplementation(() => ({
    get matches() {
      return matches;
    },
    addEventListener: (_: string, l: Listener) => listeners.add(l),
    removeEventListener: (_: string, l: Listener) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
  return {
    set(v: boolean) {
      matches = v;
      listeners.forEach((l) => l({ matches: v }));
    },
    count: () => listeners.size,
  };
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  document.documentElement.style.removeProperty("--sk-paper");
});
afterEach(() => vi.restoreAllMocks());

describe("resolveTheme", () => {
  it.each([
    ["system", false, "dawn"],
    ["system", true, "dusk"],
    ["dawn", true, "dawn"],
    ["dawn", false, "dawn"],
    ["dusk", true, "dusk"],
    ["dusk", false, "dusk"],
  ] as const)("%s with prefersDark=%s gives %s", (pref, dark, expected) => {
    expect(resolveTheme(pref, dark)).toBe(expected);
  });
});

describe("theme storage", () => {
  it("defaults to system when missing or invalid", () => {
    expect(readThemePreference()).toBe("system");
    localStorage.setItem("mindmate.theme", "neon");
    expect(readThemePreference()).toBe("system");
  });

  it("round-trips valid values", () => {
    for (const p of ["dawn", "dusk", "system"] as const) {
      writeThemePreference(p);
      expect(readThemePreference()).toBe(p);
    }
  });

  it("tolerates storage errors", () => {
    const bad = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(readThemePreference(bad)).toBe("system");
    expect(() => writeThemePreference("dusk", bad)).not.toThrow();
  });

  it("reads language with an en default", () => {
    expect(readLanguage()).toBe("en");
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "roman_ur");
    expect(readLanguage()).toBe("roman_ur");
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "ur");
    expect(readLanguage()).toBe("en");
  });
});

describe("applyTheme", () => {
  it("sets data-theme and the theme-color meta from --sk-paper", () => {
    document.documentElement.style.setProperty("--sk-paper", "tokenvalue");
    applyTheme("dusk");
    expect(document.documentElement.dataset.theme).toBe("dusk");
    expect(document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content).toBe("tokenvalue");
  });
});

describe("useTheme", () => {
  it("follows system changes live while system, and cleans up", () => {
    const mq = mockMatchMedia(false);
    const { result, unmount } = renderHook(() => useTheme());
    expect(result.current.resolved).toBe("dawn");
    expect(document.documentElement.dataset.theme).toBe("dawn");
    act(() => mq.set(true));
    expect(result.current.resolved).toBe("dusk");
    expect(document.documentElement.dataset.theme).toBe("dusk");
    unmount();
    expect(mq.count()).toBe(0);
  });

  it("manual choice overrides the system and is stored", () => {
    const mq = mockMatchMedia(true);
    const { result } = renderHook(() => useTheme());
    expect(result.current.resolved).toBe("dusk");
    act(() => result.current.setPreference("dawn"));
    expect(result.current.resolved).toBe("dawn");
    expect(localStorage.getItem("mindmate.theme")).toBe("dawn");
    expect(mq.count()).toBe(0);
    act(() => mq.set(true));
    expect(result.current.resolved).toBe("dawn");
    act(() => result.current.setPreference("dusk"));
    expect(document.documentElement.dataset.theme).toBe("dusk");
  });

  it("restores a stored preference", () => {
    mockMatchMedia(false);
    localStorage.setItem("mindmate.theme", "dusk");
    const { result } = renderHook(() => useTheme());
    expect(result.current.preference).toBe("dusk");
    expect(result.current.resolved).toBe("dusk");
  });
});

describe("useThemeTokens", () => {
  it("reads CSS variables and updates when data-theme changes", async () => {
    document.documentElement.style.setProperty("--sk-primary", "one");
    const { result } = renderHook(() => useThemeTokens());
    expect(result.current.primary).toBe("one");
    await act(async () => {
      document.documentElement.style.setProperty("--sk-primary", "two");
      document.documentElement.dataset.theme = "dusk";
      await Promise.resolve();
    });
    expect(result.current.primary).toBe("two");
    document.documentElement.style.removeProperty("--sk-primary");
  });
});
