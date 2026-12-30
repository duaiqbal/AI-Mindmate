import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import AppShell from "../AppShell";
import { AuthProvider } from "../auth/AuthProvider";
import type { AuthClientLike } from "../auth/context";
import { createFakeAuthClient } from "../auth/testing";
import i18n from "../i18n";
import { server } from "../mocks/server";
import { Disclosure } from "../ui/Disclosure";

/*
  Accessibility checks (WCAG 2.2 AA, requirement 31). Testing Library role queries and
  plain DOM reads only; no accessibility-testing dependency. The real app shell is rendered
  with MSW in dev status (no sign-in), so the gate reaches the app once consent is on file.
*/

const CONSENT = {
  id: "c1",
  consent_type: "data_processing",
  granted_at: "2025-01-01T00:00:00Z",
  revoked_at: null,
};

let restoreMatchMedia: (() => void) | null = null;

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  server.resetHandlers();
  restoreMatchMedia?.();
  restoreMatchMedia = null;
});
afterAll(() => server.close());
beforeEach(async () => {
  await i18n.changeLanguage("en");
  server.use(
    http.post("*/v1/chat/opener", () =>
      HttpResponse.json({ opener: null, language: "en", seeds_version: "t", source: "none" }),
    ),
    http.get("*/v1/mood/trends", () =>
      HttpResponse.json({
        window_days: 30,
        points: [
          { day: "2025-01-01", average_mood: 3.5, count: 2 },
          { day: "2025-01-02", average_mood: 4, count: 1 },
        ],
      }),
    ),
  );
});

function renderAt(path: string, client: AuthClientLike | null = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <AppShell />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function withConsent() {
  server.use(http.get("*/v1/consent", () => HttpResponse.json([CONSENT])));
}

function mockReducedMotion() {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: /prefers-reduced-motion:\s*reduce/.test(query),
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  restoreMatchMedia = () => {
    if (original) window.matchMedia = original;
    else Reflect.deleteProperty(window, "matchMedia");
  };
}

/* ---------- generic page checks ---------- */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const LANDMARK_ROLES = ["banner", "main", "navigation", "complementary", "contentinfo", "region", "search"] as const;

/** Name of a landmark from aria-label or aria-labelledby (enough for landmarks). */
function landmarkName(el: Element): string {
  const label = el.getAttribute("aria-label")?.trim();
  if (label) return label;
  const ids = el.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
  return ids
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
    .join(" ")
    .trim();
}

/** A header inside main or a sectioning element is not a page banner. */
function banners(): HTMLElement[] {
  return screen
    .queryAllByRole("banner")
    .filter((el) => !el.closest("main, article, section, aside, nav"));
}

function hasLabel(el: Element): boolean {
  if (el.getAttribute("aria-label")?.trim()) return true;
  const ids = el.getAttribute("aria-labelledby")?.split(/\s+/).filter(Boolean) ?? [];
  if (ids.some((id) => document.getElementById(id)?.textContent?.trim())) return true;
  const labels = (el as HTMLInputElement).labels;
  return Boolean(labels && Array.from(labels).some((l) => l.textContent?.trim()));
}

/** Every structural and naming check that applies to any rendered state of the app. */
function expectAccessibleStructure({ ready }: { ready: boolean }) {
  // Landmarks.
  expect(banners()).toHaveLength(1);
  const mains = screen.getAllByRole("main");
  expect(mains).toHaveLength(1);
  expect(mains[0]).toHaveAttribute("id", "main");
  const navs = screen.queryAllByRole("navigation");
  if (ready) {
    expect(navs).toHaveLength(1);
    expect(navs[0]).toHaveAttribute("aria-label", "Main");
  } else {
    expect(navs).toHaveLength(0);
  }
  const seen = new Map<string, number>();
  for (const role of LANDMARK_ROLES) {
    const found = role === "banner" ? banners() : screen.queryAllByRole(role);
    for (const el of found) {
      const name = landmarkName(el);
      if (found.length > 1) expect(name, `${role} landmark needs a name when there are several`).not.toBe("");
      const key = `${role}:${name}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  const duplicates = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
  expect(duplicates).toEqual([]);

  // Exactly one h1 (hidden ones included, so an sr-only or inert one still counts).
  expect(screen.getAllByRole("heading", { level: 1, hidden: true })).toHaveLength(1);
  expect(document.querySelectorAll("h1")).toHaveLength(1);

  // Names: every button and link; every form control.
  for (const role of ["button", "link"] as const) {
    const all = screen.queryAllByRole(role);
    const named = new Set(screen.queryAllByRole(role, { name: /\S/ }));
    const unnamed = all.filter((el) => !named.has(el)).map((el) => el.outerHTML);
    expect(unnamed, `${role}s without an accessible name`).toEqual([]);
  }
  const unlabelled = Array.from(
    document.body.querySelectorAll('input:not([type="hidden"]), select, textarea'),
  )
    .filter((el) => !hasLabel(el))
    .map((el) => el.outerHTML);
  expect(unlabelled, "form controls without a label").toEqual([]);

  // No positive tabindex.
  const positive = Array.from(document.querySelectorAll<HTMLElement>("[tabindex]"))
    .filter((el) => Number(el.getAttribute("tabindex")) > 0)
    .map((el) => el.outerHTML);
  expect(positive).toEqual([]);

  // Images and icons: hidden from assistive technology, or named.
  const unnamedImages = Array.from(document.body.querySelectorAll("svg, img, [role='img']"))
    .filter((el) => !el.closest('[aria-hidden="true"]'))
    .filter((el) => !el.parentElement?.closest('[role="img"][aria-label]'))
    .filter((el) => {
      if (el.tagName === "IMG") return !el.hasAttribute("alt");
      return !(el.getAttribute("aria-label")?.trim() || el.getAttribute("aria-labelledby"));
    })
    .map((el) => el.outerHTML.slice(0, 120));
  expect(unnamedImages, "images or icons with neither aria-hidden nor a name").toEqual([]);

  // Skip link: first focusable element, targets #main, and moves focus there.
  const first = document.querySelector<HTMLElement>(FOCUSABLE);
  const skip = screen.getByRole("link", { name: "Skip to content" });
  expect(first).toBe(skip);
  expect(skip).toHaveAttribute("href", "#main");
}

/* ---------- routes ---------- */

interface RouteCase {
  path: string;
  /** Link text used to reach it. */
  link: string;
  h1: () => string;
  /** Wait for the screen's data so its controls are part of the checks. */
  loaded: () => Promise<void>;
}

const ROUTES: RouteCase[] = [
  {
    path: "/talk",
    link: "Talk",
    h1: () => i18n.t("chat.title"),
    loaded: async () => {
      expect(await screen.findByRole("log")).toBeInTheDocument();
      await screen.findByText(i18n.t("chat.emptyTitle"));
    },
  },
  {
    path: "/check-in",
    link: "Check-in",
    h1: () => i18n.t("checkin.title"),
    loaded: async () => {
      await screen.findByText(i18n.t("checkin.todayEmpty"));
    },
  },
  {
    path: "/patterns",
    link: "Patterns",
    h1: () => i18n.t("patterns.title"),
    loaded: async () => {
      expect((await screen.findAllByRole("article")).length).toBeGreaterThan(0);
    },
  },
  {
    path: "/trends",
    link: "Trends",
    h1: () => i18n.t("trends.title"),
    loaded: async () => {
      await screen.findByRole("img", { name: /2 days with a check-in/ }, { timeout: 15000 });
    },
  },
  {
    path: "/memory",
    link: "What I remember",
    h1: () => i18n.t("memory.title"),
    loaded: async () => {
      await screen.findByText(i18n.t("memory.empty"));
    },
  },
  {
    path: "/settings",
    link: "Settings",
    h1: () => i18n.t("settings.title"),
    loaded: async () => {
      await screen.findByRole("button", { name: i18n.t("settings.deleteAccount") });
    },
  },
  {
    path: "/help",
    link: "Help now",
    h1: () => i18n.t("help.title"),
    loaded: async () => {
      await waitFor(() => expect(screen.queryByText(i18n.t("help.loading"))).not.toBeInTheDocument());
    },
  },
];

async function goTo(route: RouteCase) {
  if (route.path === "/help") {
    fireEvent.click(screen.getByRole("link", { name: "Help now" }));
    return;
  }
  const nav = screen.getByRole("navigation", { name: "Main" });
  fireEvent.click(Array.from(nav.querySelectorAll("a")).find((a) => a.textContent === route.link)!);
}

describe("each route", () => {
  it.each(ROUTES)(
    "$path: landmarks, one h1 with focus after navigation, names, labels, icons, skip link",
    async (route) => {
      withConsent();
      // Start on another screen so the route is reached by navigation.
      renderAt(route.path === "/help" ? "/talk" : "/help");
      await screen.findByRole("navigation", { name: "Main" });
      await screen.findByRole("heading", {
        level: 1,
        name: route.path === "/help" ? i18n.t("chat.title") : i18n.t("help.title"),
      });

      await goTo(route);
      const h1 = await screen.findByRole("heading", { level: 1, name: route.h1() });
      await waitFor(() => expect(h1).toHaveFocus());
      expect(document.title).toBe(`${route.h1()} · MindMate`);
      await route.loaded();

      expectAccessibleStructure({ ready: true });
      expect(document.querySelectorAll("main h1")).toHaveLength(1);

      // The current page is marked in the navigation or the Help now link.
      if (route.path === "/help") {
        expect(screen.getByRole("link", { name: "Help now" })).toHaveAttribute("aria-current", "page");
      } else {
        const nav = screen.getByRole("navigation", { name: "Main" });
        expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
      }
    },
    30000,
  );

  it("the skip link moves focus to #main", async () => {
    withConsent();
    renderAt("/talk");
    await screen.findByRole("navigation", { name: "Main" });
    fireEvent.click(screen.getByRole("link", { name: "Skip to content" }));
    expect(document.getElementById("main")).toHaveFocus();
  });
});

describe("login and consent states", () => {
  it("login: landmarks, one h1, labelled controls, no navigation", async () => {
    renderAt("/talk", createFakeAuthClient(null).client);
    await screen.findByLabelText("Email");
    await screen.findByRole("heading", { level: 1 });
    expectAccessibleStructure({ ready: false });
  });

  it("consent: landmarks, one h1, named buttons, no navigation", async () => {
    renderAt("/talk"); // dev status, default handler returns no consent
    await screen.findByText("Before we begin");
    await screen.findByRole("heading", { level: 1 });
    expectAccessibleStructure({ ready: false });
  });
});

/* ---------- live regions ---------- */

describe("live regions", () => {
  it("chat log is role=log, polite, named; thinking status sits outside it", async () => {
    withConsent();
    server.use(
      http.post("*/v1/chat", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      }),
    );
    renderAt("/talk");
    const log = await screen.findByRole("log");
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(log).toHaveAttribute("aria-label", "Conversation");

    fireEvent.change(await screen.findByLabelText("Your message"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    const thinking = (await screen.findByText(i18n.t("chat.thinking"))).closest('[role="status"]');
    expect(thinking).not.toBeNull();
    expect(log).not.toContainElement(thinking as HTMLElement);
  });

  it("check-in save announces through a status region that was already on the page", async () => {
    withConsent();
    renderAt("/check-in");
    await screen.findByText(i18n.t("checkin.todayEmpty"));
    const before = Array.from(document.querySelectorAll('[role="status"]'));
    fireEvent.click(screen.getByRole("radio", { name: "Very good" }));
    fireEvent.click(screen.getByRole("button", { name: "Save check-in" }));
    const saved = await screen.findByText(/^Saved at /);
    const region = saved.closest('[role="status"]');
    expect(region).not.toBeNull();
    expect(before).toContain(region);
  });

  it("memory save announces through a polite region that was already on the page", async () => {
    withConsent();
    renderAt("/memory");
    fireEvent.change(await screen.findByLabelText("Something you'd like MindMate to keep"), {
      target: { value: "likes tea" },
    });
    const before = Array.from(document.querySelectorAll('[aria-live="polite"]'));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const added = await screen.findByText("Added.", { selector: '[aria-live="polite"]' });
    expect(before).toContain(added);
  });

  it("a correction on Patterns announces through a polite region that was already on the page", async () => {
    withConsent();
    renderAt("/patterns");
    const buttons = await screen.findAllByRole("button", { name: "That's not right" });
    const before = Array.from(document.querySelectorAll('[aria-live="polite"]'));
    fireEvent.click(buttons[0]);
    const confirmation = await screen.findByText(i18n.t("insight.removed"));
    const region = confirmation.closest('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(before).toContain(region);
  });
});

/* ---------- keyboard ---------- */

/** Native buttons activate on Enter (keydown) and Space (keyup); jsdom has no default action, so follow it. */
function pressKey(el: HTMLElement, key: "Enter" | " ") {
  expect(el.tagName).toBe("BUTTON");
  const down = fireEvent.keyDown(el, { key });
  if (key === "Enter") {
    if (down) fireEvent.click(el);
    return;
  }
  const up = fireEvent.keyUp(el, { key });
  if (down && up) fireEvent.click(el);
}

describe("keyboard", () => {
  it("Disclosure toggles with Enter and with Space", () => {
    render(<Disclosure summary="How was this worked out?">Details</Disclosure>);
    const toggle = screen.getByRole("button", { name: "How was this worked out?" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("type", "button");

    pressKey(toggle, "Enter");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Details")).toBeInTheDocument();
    pressKey(toggle, "Enter");
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    pressKey(toggle, " ");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    pressKey(toggle, " ");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("Settings delete dialog: Tab is trapped, Escape closes and focus returns to the trigger", async () => {
    withConsent();
    renderAt("/settings");
    const trigger = await screen.findByRole("button", { name: "Delete my account" });
    trigger.focus(); // a real click focuses the button first
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog", { name: "Delete your account?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    expect(items.length).toBeGreaterThanOrEqual(2);
    const head = items[0];
    const tail = items[items.length - 1];

    tail.focus();
    fireEvent.keyDown(tail, { key: "Tab" });
    expect(head).toHaveFocus();
    head.focus();
    fireEvent.keyDown(head, { key: "Tab", shiftKey: true });
    expect(tail).toHaveFocus();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    fireEvent.keyDown(tail, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("Check-in scale: arrow keys move the selection and focus, and stop at the ends", async () => {
    withConsent();
    renderAt("/check-in");
    const group = await screen.findByRole("group", { name: /mood right now/i });
    const radios = () => within(group).getAllByRole("radio");
    expect(radios()).toHaveLength(5);

    // Tabbing into an empty group lands on the first radio; ArrowRight moves to the second.
    radios()[0].focus();
    fireEvent.keyDown(radios()[0], { key: "ArrowRight" });
    expect(radios()[1]).toBeChecked();
    expect(radios()[1]).toHaveFocus();

    fireEvent.keyDown(radios()[1], { key: "ArrowDown" });
    expect(radios()[2]).toBeChecked();
    expect(radios()[2]).toHaveFocus();

    fireEvent.keyDown(radios()[2], { key: "ArrowLeft" });
    expect(radios()[1]).toBeChecked();
    fireEvent.keyDown(radios()[1], { key: "ArrowUp" });
    expect(radios()[0]).toBeChecked();
    fireEvent.keyDown(radios()[0], { key: "ArrowLeft" });
    expect(radios()[0]).toBeChecked();
    expect(radios()[0]).toHaveFocus();

    radios()[4].focus();
    fireEvent.click(radios()[4]);
    fireEvent.keyDown(radios()[4], { key: "ArrowRight" });
    expect(radios()[4]).toBeChecked();
  });
});

/* ---------- reduced motion ---------- */

describe("reduced motion", () => {
  it("every screen still renders with prefers-reduced-motion: reduce", async () => {
    mockReducedMotion();
    expect(window.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(true);
    withConsent();
    renderAt("/talk");
    await screen.findByRole("navigation", { name: "Main" });
    for (const route of ROUTES) {
      await goTo(route);
      await screen.findByRole("heading", { level: 1, name: route.h1() });
    }
    expectAccessibleStructure({ ready: true });
  }, 30000);

  it("the thinking indicator holds still: CSS turns its animation off under reduce", async () => {
    mockReducedMotion();
    withConsent();
    server.use(
      http.post("*/v1/chat", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      }),
    );
    renderAt("/talk");
    fireEvent.change(await screen.findByLabelText("Your message"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    const status = (await screen.findByText(i18n.t("chat.thinking"))).closest('[role="status"]') as HTMLElement;

    // jsdom does not apply stylesheets, so check the class the rule targets and the rule itself.
    const mark = status.querySelector("svg");
    expect(mark).toHaveClass("mm-breathe");
    const reduceBlock = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^@]*?\.mm-breathe\s*\{[^}]*animation:\s*none/;
    const indexCss = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(indexCss).toMatch(reduceBlock);
  });

  it("no unguarded Tailwind animation class is on screen while Patterns loads", async () => {
    mockReducedMotion();
    withConsent();
    server.use(
      http.get("*/v1/insights", async () => {
        await delay("infinite");
        return HttpResponse.json({});
      }),
    );
    renderAt("/patterns");
    await screen.findByText(i18n.t("patterns.loading"));
    const unguarded = Array.from(document.querySelectorAll("[class]"))
      .filter((el) => (el.getAttribute("class") ?? "").split(/\s+/).some((c) => /^animate-/.test(c)))
      .map((el) => el.getAttribute("class"));
    expect(unguarded).toEqual([]);
  });
});
