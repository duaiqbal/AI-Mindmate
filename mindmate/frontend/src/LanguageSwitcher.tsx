import { useTranslation } from "react-i18next";

import { setLanguage } from "./i18n/language";
import { SUPPORTED_LANGUAGES, type AppLanguage } from "./i18n/languages";

const LABELS: Record<AppLanguage, string> = {
  en: "English",
  roman_ur: "Roman Urdu",
};

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  return (
    <div role="group" aria-label="Language" className="flex gap-2">
      {SUPPORTED_LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={i18n.language === lang}
          onClick={() => void setLanguage(lang)}
          className={
            i18n.language === lang
              ? "min-h-11 rounded-xl bg-primary px-3 text-on-primary"
              : "min-h-11 rounded-xl border border-line-strong px-3 text-ink hover:bg-sunken"
          }
        >
          {LABELS[lang]}
        </button>
      ))}
    </div>
  );
}