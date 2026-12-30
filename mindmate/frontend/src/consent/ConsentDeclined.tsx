import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";

interface Props {
  onReadAgain: () => void;
}

/** Shown after "Not now". Nothing is stored; it lasts for the session only. */
export function ConsentDeclined({ onReadAgain }: Props) {
  const { t } = useTranslation();
  return (
    <Card as="section" aria-labelledby="declined-title" className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 id="declined-title" className="font-serif text-2xl font-semibold text-ink">
        {t("consent.declinedTitle")}
      </h1>
      <p className="text-base text-ink-muted">{t("consent.declinedBody")}</p>
      <Link
        to="/help"
        className="inline-flex min-h-[44px] items-center text-base font-medium text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {t("consent.declinedHelp")}
      </Link>
      <div>
        <Button variant="secondary" onClick={onReadAgain}>
          {t("consent.reviewAgain")}
        </Button>
      </div>
    </Card>
  );
}
