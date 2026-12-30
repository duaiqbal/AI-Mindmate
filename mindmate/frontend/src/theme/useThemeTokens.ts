import { useEffect, useState } from "react";

export interface ThemeTokens {
  primary: string;
  line: string;
  inkMuted: string;
  raised: string;
  ink: string;
}

const VARS: Record<keyof ThemeTokens, string> = {
  primary: "--sk-primary",
  line: "--sk-line",
  inkMuted: "--sk-ink-muted",
  raised: "--sk-raised",
  ink: "--sk-ink",
};

export function readThemeTokens(doc: Document = document): ThemeTokens {
  const style = (doc.defaultView ?? window).getComputedStyle(doc.documentElement);
  const out = {} as ThemeTokens;
  for (const k of Object.keys(VARS) as (keyof ThemeTokens)[]) {
    out[k] = style.getPropertyValue(VARS[k]).trim();
  }
  return out;
}

/** Resolved token values for chart libraries; recomputed when `data-theme` changes. */
export function useThemeTokens(): ThemeTokens {
  const [tokens, setTokens] = useState<ThemeTokens>(() => readThemeTokens());
  useEffect(() => {
    const update = () => setTokens(readThemeTokens());
    update();
    const obs = new MutationObserver(update);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  return tokens;
}
