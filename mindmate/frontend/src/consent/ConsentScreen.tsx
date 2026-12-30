import { useTranslation } from "react-i18next";

interface Props {
  onConsent: () => void;
  pending?: boolean;
  failed?: boolean;
}

export function ConsentScreen({ onConsent, pending = false, failed = false }: Props) {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-xl rounded-xl bg-surface p-6 shadow-sm">
      <h1 className="mb-3 text-xl font-semibold text-ink">{t("consent.title")}</h1>
      <p className="mb-6 text-ink-muted">{t("consent.body")}</p>
      {failed && (
        <p role="alert" className="mb-3 text-accent">
          {t("consent.error")}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        className="rounded-md bg-primary px-4 py-2 text-surface disabled:opacity-60"
        onClick={onConsent}
      >
        {t("consent.agree")}
      </button>
    </section>
  );
}
