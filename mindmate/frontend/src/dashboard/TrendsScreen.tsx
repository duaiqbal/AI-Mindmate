import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useMoodTrends } from "../api/hooks";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { TrendSummary } from "./TrendSummary";

const MoodChart = lazy(() => import("./MoodChart"));

const WINDOW_DAYS = 30;
const CHART_HEIGHT = 260;

export function TrendsScreen() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useMoodTrends(WINDOW_DAYS);
  const points = data?.points ?? [];
  const days = data?.window_days ?? WINDOW_DAYS;

  let body;
  if (isLoading) {
    body = (
      <p role="status" className="text-base text-ink-muted">
        {t("trends.loading")}
      </p>
    );
  } else if (isError || !data) {
    body = (
      <Notice
        tone="error"
        action={
          <Button variant="secondary" onClick={() => void refetch()}>
            {t("trends.retry")}
          </Button>
        }
      >
        {t("trends.error")}
      </Notice>
    );
  } else if (points.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-sunken p-6 text-center">
        <h2 className="font-serif text-xl text-ink">{t("trends.emptyTitle", { days })}</h2>
        <p className="text-base text-ink-muted">{t("trends.emptyBody")}</p>
        <Link to="/check-in" className="text-primary underline">
          {t("trends.goCheckIn")}
        </Link>
      </div>
    );
  } else {
    body = (
      <>
        {data.trend ? <TrendSummary trend={data.trend} /> : null}
        <Suspense fallback={<div style={{ height: CHART_HEIGHT }} className="rounded-2xl bg-sunken" />}>
          <MoodChart points={points} />
        </Suspense>
      </>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold text-ink">{t("trends.title")}</h1>
      <p className="text-base text-ink-muted">{t("trends.intro", { days })}</p>
      {body}
    </section>
  );
}
