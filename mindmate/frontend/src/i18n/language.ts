import i18n from "i18next";

import { SUPPORTED_LANGUAGES, type AppLanguage } from "./languages";

export const LANGUAGE_STORAGE_KEY = "mindmate.lang";

function defaultStorage(): Pick<Storage, "getItem"> | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** Stored language, or "en". The language is never chosen automatically. */
export function readLanguage(storage: Pick<Storage, "getItem"> | undefined = defaultStorage()): AppLanguage {
  try {
    const v = storage?.getItem(LANGUAGE_STORAGE_KEY);
    return (SUPPORTED_LANGUAGES as readonly string[]).includes(v ?? "") ? (v as AppLanguage) : "en";
  } catch {
    return "en";
  }
}

export function htmlLangFor(lang: string): "en" | "ur-Latn" {
  return lang === "roman_ur" ? "ur-Latn" : "en";
}

/** Changes the i18n language and persists the choice. */
export async function setLanguage(lang: AppLanguage): Promise<void> {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    /* storage unavailable: the choice lasts for this session only */
  }
  await i18n.changeLanguage(lang);
}
