import { useTranslation } from "react-i18next";

// Placeholder. Task 5.2 builds the real Patterns screen.
export function PatternsScreen() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-semibold text-ink">{t("patterns.title")}</h1>
      <p className="text-ink-muted">{t("patterns.placeholder")}</p>
    </section>
  );
}
