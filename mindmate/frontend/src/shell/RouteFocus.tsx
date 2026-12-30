import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Keeps the page title in step with the screen h1 and, after a navigation (not on first
 * load), moves focus to that h1. `stateKey` re-runs the title update when the gate swaps
 * the body (login, consent, app) without a path change. Render after the content so the
 * h1 already exists when the effect runs.
 */
export function RouteFocus({ stateKey }: { stateKey: string }) {
  const { pathname } = useLocation();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    const h1 = document.querySelector<HTMLElement>("#main h1");
    const name = h1?.textContent?.trim();
    document.title = name ? `${name} · MindMate` : "MindMate";
    const navigated = lastPath.current !== null && lastPath.current !== pathname;
    lastPath.current = pathname;
    if (navigated && h1) {
      h1.tabIndex = -1;
      h1.focus();
    }
  }, [pathname, stateKey]);

  return null;
}
