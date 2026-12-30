import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { TrendResult } from "../api/types";
import { Disclosure } from "../ui/Disclosure";
import { formatP, trendCopy } from "./trendCopy";

export function TrendSummary({ trend }: { trend: TrendResult }) {
  const { t } = useTranslation();
  const copy = trendCopy(trend);
  if (!copy) return null;
  const unavailable = copy.key === "unavailable";

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-raised p-4">
      <p className="text-base text-ink">{t(`trends.${copy.key}`, copy.params)}</p>
      {!unavailable ? <p className="text-sm text-ink-muted">{t("trends.daysCount", { n: trend.n })}</p> : null}
      <p className="text-sm text-ink-muted">{t("trends.scope")}</p>
      {trend.label === "falling" && !unavailable ? (
        <p className="text-sm">
          <Link to="/talk" className="text-primary underline">
            {t("trends.fallingTalk")}
          </Link>
        </p>
      ) : null}
      {!unavailable ? (
        <Disclosure summary={t("trends.how.toggle")}>
          <div className="space-y-2 text-sm text-ink-muted">
            <p>{t("trends.how.method")}</p>
            <p>{t("trends.how.higher")}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-ink">
              <dt>{t("trends.how.days")}</dt>
              <dd>{trend.n}</dd>
              <dt>S</dt>
              <dd>{trend.s}</dd>
              <dt>z</dt>
              <dd>{trend.z.toFixed(2)}</dd>
              <dt>p</dt>
              <dd>{formatP(trend.p)}</dd>
              <dt>{t("trends.how.slope")}</dt>
              <dd>{trend.sen_slope.toFixed(3)}</dd>
            </dl>
            {trend.min_n != null && trend.alpha != null ? (
              <p>{t("trends.how.limits", { min: trend.min_n, alpha: trend.alpha })}</p>
            ) : null}
            <p>{t("trends.how.policy", { version: trend.policy_version })}</p>
          </div>
        </Disclosure>
      ) : null}
    </div>
  );
}
