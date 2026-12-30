import { useTranslation } from "react-i18next";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMoodTrends } from "../api/hooks";

export function DashboardScreen() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useMoodTrends();
  const points = data?.points ?? [];
  return (
    <section className="mx-auto max-w-2xl">
      <h2 className="mb-4 text-xl font-semibold text-ink">{t("dashboard.title")}</h2>
      <h3 className="mb-2 text-ink-muted">{t("dashboard.trend")}</h3>
      {isLoading ? (
        <p role="status" className="text-ink-muted">
          {t("dashboard.loading")}
        </p>
      ) : isError ? (
        <div>
          <p role="alert" className="mb-3 text-accent">
            {t("dashboard.error")}
          </p>
          <button
            type="button"
            className="rounded-md bg-primary px-4 py-2 text-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            onClick={() => void refetch()}
          >
            {t("chat.retry")}
          </button>
        </div>
      ) : points.length === 0 ? (
        <p className="text-ink-muted">{t("dashboard.empty")}</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-ink-muted">
            {t("dashboard.window", { days: data?.window_days })}
          </p>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <LineChart data={points}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis domain={[1, 5]} />
                <Tooltip />
                {/* data-blue is used for the chart series (AA for graphics) */}
                <Line type="monotone" dataKey="average_mood" stroke="var(--sk-primary)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {/* Text equivalent of the chart (also readable by screen readers). */}
          <ul className="mt-3 space-y-1 text-sm text-ink">
            {points.map((p) => (
              <li key={p.day}>
                {t("dashboard.pointSummary", {
                  day: p.day,
                  average: p.average_mood,
                  count: p.count,
                })}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
