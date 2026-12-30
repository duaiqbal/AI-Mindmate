import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Keeps the page title in step with the screen h1 and, after a navigation (not on first
 * load), moves focus to that h1. `stateKey` re-runs the title update when the gate swaps
 * the body (login, consent, app) without a path change. Render after the content so the
 * h1 already exists when the effect runs. A lazy screen has no h1 yet: the effect then
 * watches `#main` until one appears (or the route changes again) and applies title and focus.
 */
export function RouteFocus({ stateKey }: { stateKey: string }) {
  const { pathname } = useLocation();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    const navigated = lastPath.current !== null && lastPath.current !== pathname;
    lastPath.current = pathname;

    const apply = (h1: HTMLElement | null) => {
      const name = h1?.textContent?.trim();
      document.title = name ? `${name} · MindMate` : "MindMate";
      if (navigated && h1) {
        h1.tabIndex = -1;
        h1.focus();
      }
    };

    const main = document.getElementById("main");
    const h1 = main?.querySelector<HTMLElement>("h1") ?? null;
    apply(h1);
    if (h1 || !main) return;

    // Screen still loading: wait for its h1, then set the title (and focus after a navigation).
    const observer = new MutationObserver(() => {
      const found = main.querySelector<HTMLElement>("h1");
      if (found) {
        observer.disconnect();
        apply(found);
      }
    });
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname, stateKey]);

  return null;
}
