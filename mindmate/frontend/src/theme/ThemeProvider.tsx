import type { ReactNode } from "react";

import { ThemeContext, useThemeState } from "./useTheme";

/** Single owner of the theme state; mount once at the app root. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const state = useThemeState(true);
  return <ThemeContext.Provider value={state}>{children}</ThemeContext.Provider>;
}
