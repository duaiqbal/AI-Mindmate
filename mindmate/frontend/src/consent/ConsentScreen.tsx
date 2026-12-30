import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Disclosure } from "../ui/Disclosure";
import { Notice } from "../ui/Notice";

interface Props {
  onConsent: () => void;
  onDecline: () => void;
  pending?: boolean;
  failed?: boolean;
}

const RULES = ["noDiagnosis", "noMedication", "noCause", "asks"] as const;
const STORED = ["messages", "moods", "evidence", "traces", "memory", "choice"] as const;

/** Same variant and classes on both choices: neither is made to look like the right one. */
const CHOICE_CLASS = "w-full";

export function ConsentScreen({ onConsent, onDecline, pending = false, failed = false }: Props) {
  const { t } = useTranslation();
  return (
    <Card as="section" aria-labelledby="consent-title" className="mx-auto flex max-w-xl flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 id="consent-title" className="font-serif text-2xl font-semibold text-ink">
          {t("consent.title")}
        </h1>
        <p className="text-base text-ink-muted">{t("consent.lead")}</p>
      </header>

      <section aria-labelledby="consent-rules-title" className="rounded-xl bg-sunken p-4">
        <h2 id="consent-rules-title" className="mb-2 font-serif text-lg font-semibold text-ink">
          {t("consent.rules.title")}
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-base text-ink">
          {RULES.map((key) => (
            <li key={key}>{t(`consent.rules.${key}`)}</li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <Disclosure summary={t("consent.storedTitle")}>
          <ul className="list-disc space-y-2 pl-5 text-base text-ink-muted">
            {STORED.map((key) => (
              <li key={key}>{t(`consent.stored.${key}`)}</li>
            ))}
          </ul>
        </Disclosure>
        <Disclosure summary={t("consent.aiTitle")}>
          <div className="space-y-2 text-base text-ink-muted">
            <p>{t("consent.ai")}</p>
            <p>{t("consent.aiCrisis")}</p>
          </div>
        </Disclosure>
        <Disclosure summary={t("consent.whoTitle")}>
          <p className="text-base text-ink-muted">{t("consent.who")}</p>
        </Disclosure>
        <Disclosure summary={t("consent.controlTitle")}>
          <p className="text-base text-ink-muted">{t("consent.control")}</p>
        </Disclosure>
      </div>

      {failed && (
        <Notice tone="error" role="alert">
          {t("consent.error")}
        </Notice>
      )}
      {pending && (
        <p role="status" className="text-sm text-ink-muted">
          {t("consent.saving")}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 min-[24rem]:grid-cols-2">
        <Button variant="secondary" className={CHOICE_CLASS} disabled={pending} aria-busy={pending} onClick={onConsent}>
          {t("consent.agree")}
        </Button>
        <Button variant="secondary" className={CHOICE_CLASS} disabled={pending} onClick={onDecline}>
          {t("consent.notNow")}
        </Button>
      </div>
    </Card>
  );
}
