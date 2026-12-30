export type ThemePreference = "system" | "dawn" | "dusk";
export type ResolvedTheme = "dawn" | "dusk";

export const THEME_STORAGE_KEY = "mindmate.theme";

const PREFERENCES: readonly string[] = ["system", "dawn", "dusk"];

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function readThemePreference(
  storage: Pick<Storage, "getItem"> | undefined = defaultStorage(),
): ThemePreference {
  try {
    const v = storage?.getItem(THEME_STORAGE_KEY) ?? "";
    return PREFERENCES.includes(v) ? (v as ThemePreference) : "system";
  } catch {
    return "system";
  }
}

export function writeThemePreference(
  pref: ThemePreference,
  storage: Pick<Storage, "setItem"> | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    /* storage unavailable: the choice lasts for this session only */
  }
}

export function resolveTheme(pref: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (pref === "dawn" || pref === "dusk") return pref;
  return prefersDark ? "dusk" : "dawn";
}

/** Sets `data-theme` and the theme-color meta to the theme's paper token. */
export function applyTheme(theme: ResolvedTheme, doc: Document = document): void {
  const root = doc.documentElement;
  root.dataset.theme = theme;
  const paper = (doc.defaultView ?? window).getComputedStyle(root).getPropertyValue("--sk-paper").trim();
  let meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = doc.createElement("meta");
    meta.name = "theme-color";
    doc.head.appendChild(meta);
  }
  if (paper) meta.content = paper;
}

export const DARK_QUERY = "(prefers-color-scheme: dark)";
