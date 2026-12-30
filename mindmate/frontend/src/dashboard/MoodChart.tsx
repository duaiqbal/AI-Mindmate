import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MoodTrendPoint } from "../api/types";
import { useThemeTokens } from "../theme/useThemeTokens";

export const CHART_HEIGHT = 260;

/** Recharts line chart. Default export so TrendsScreen can load it with React.lazy. */
export default function MoodChart({ points }: { points: MoodTrendPoint[] }) {
  const { t } = useTranslation();
  const tokens = useThemeTokens();
  const last = points[points.length - 1];
  const label = last
    ? t("trends.chartLabel", { count: points.length, latest: last.average_mood, day: last.day })
    : "";
  const tickWord = (v: number) => t(`mood.scale.${Math.round(v)}`);

  return (
    <div role="img" aria-label={label}>
      <div style={{ width: "100%", height: CHART_HEIGHT }} aria-hidden={true}>
        <ResponsiveContainer>
          <LineChart data={points}>
            <CartesianGrid vertical={false} stroke={tokens.line} />
            <XAxis
              dataKey="day"
              tickFormatter={(d: string) => d.slice(5)}
              minTickGap={16}
              tick={{ fill: tokens.inkMuted, fontSize: 12 }} stroke={tokens.line} />
            <YAxis
              domain={[1, 5]}
              ticks={[1, 2, 3, 4, 5]}
              width={84}
              tickFormatter={tickWord}
              tick={{ fill: tokens.inkMuted, fontSize: 12 }}
              stroke={tokens.line}
            />
            <Tooltip
              contentStyle={{ background: tokens.raised, border: `1px solid ${tokens.line}`, color: tokens.ink }}
            />
            <Line
              type="monotone"
              dataKey="average_mood"
              stroke={tokens.primary}
              strokeWidth={2}
              dot={{ r: 3, fill: tokens.primary, stroke: tokens.primary }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{t("trends.tableCaption")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("trends.colDay")}</th>
            <th scope="col">{t("trends.colAverage")}</th>
            <th scope="col">{t("trends.colCount")}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <td>{p.day}</td>
              <td>{p.average_mood}</td>
              <td>{p.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
