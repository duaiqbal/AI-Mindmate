import { useTranslation } from "react-i18next";

// Placeholder. Task 8.4 builds the real Help now screen (crisis resources).
export function HelpScreen() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-semibold text-ink">{t("help.title")}</h1>
      <p className="text-ink-muted">{t("help.placeholder")}</p>
    </section>
  );
}
