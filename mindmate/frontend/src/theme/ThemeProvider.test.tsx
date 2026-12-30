import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "./ThemeProvider";
import { useTheme } from "./useTheme";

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

function Consumer({ id }: { id: string }) {
  const { preference, resolved, setPreference } = useTheme();
  return (
    <div>
      <span data-testid={`${id}-state`}>{`${preference}/${resolved}`}</span>
      <button onClick={() => setPreference("dusk")}>{`${id}-dusk`}</button>
      <button onClick={() => setPreference("system")}>{`${id}-system`}</button>
    </div>
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});
afterEach(() => vi.restoreAllMocks());

describe("ThemeProvider", () => {
  it("shares state between consumers and ignores the OS unless preference is system", () => {
    const mq = mockMatchMedia(false);
    render(
      <ThemeProvider>
        <Consumer id="a" />
        <Consumer id="b" />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("b-state").textContent).toBe("system/dawn");
    expect(mq.count()).toBe(1);

    act(() => screen.getByText("a-dusk").click());
    expect(screen.getByTestId("b-state").textContent).toBe("dusk/dusk");
    expect(document.documentElement.dataset.theme).toBe("dusk");
    expect(mq.count()).toBe(0);

    act(() => mq.set(false));
    act(() => mq.set(true));
    expect(screen.getByTestId("a-state").textContent).toBe("dusk/dusk");
    expect(document.documentElement.dataset.theme).toBe("dusk");

    act(() => mq.set(false));
    act(() => screen.getByText("b-system").click());
    expect(screen.getByTestId("a-state").textContent).toBe("system/dawn");
    expect(mq.count()).toBe(1);
    act(() => mq.set(true));
    expect(screen.getByTestId("a-state").textContent).toBe("system/dusk");
    expect(document.documentElement.dataset.theme).toBe("dusk");
  });
});
