import { createContext, useCallback, useContext, useEffect, useState } from "react";

import {
  DARK_QUERY,
  applyTheme,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme";

export interface ThemeState {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (p: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeState | null>(null);

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(DARK_QUERY).matches
    : false;
}

/**
 * Owns the theme state. The OS listener exists only while the preference is
 * `system`. When `active` is false the hook holds state but touches no DOM and
 * registers no listener (used by `useTheme` when a provider supplies the state).
 */
export function useThemeState(active = true): ThemeState {
  const [preference, setPref] = useState<ThemePreference>(() => readThemePreference());
  const [prefersDark, setPrefersDark] = useState<boolean>(systemPrefersDark);

  useEffect(() => {
    if (!active || preference !== "system" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(DARK_QUERY);
    const onChange = (e: MediaQueryListEvent) => setPrefersDark(e.matches);
    setPrefersDark(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [active, preference]);

  const resolved = resolveTheme(preference, prefersDark);

  useEffect(() => {
    if (active) applyTheme(resolved);
  }, [active, resolved]);

  const setPreference = useCallback((p: ThemePreference) => {
    writeThemePreference(p);
    setPref(p);
  }, []);

  return { preference, resolved, setPreference };
}

/**
 * Reads the shared theme from `ThemeProvider`. Without a provider (isolated
 * component tests) it falls back to standalone state with the same behaviour.
 */
export function useTheme(): ThemeState {
  const shared = useContext(ThemeContext);
  const standalone = useThemeState(shared === null);
  return shared ?? standalone;
}
