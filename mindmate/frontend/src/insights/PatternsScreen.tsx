import { useIsMutating, useMutationState } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../api/client";
import { useInsights } from "../api/hooks";
import type { InsightDetail } from "../api/types";
import { QuestionMark } from "../brand/QuestionMark";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { InsightCard } from "./InsightCard";
import { toCardData } from "./toCardData";

/**
 * Patterns screen (/patterns).
 *
 * A correction removes the insight from the ["insights"] cache at once, which would unmount
 * its card and lose the confirmation. So the screen remembers every insight it has seen during
 * this visit and keeps rendering the ones whose correction is pending or saved. If a correction
 * fails, the hook restores the insight in the cache and the same card (same key) is still there.
 */
export function PatternsScreen() {
  const { t } = useTranslation();
  const query = useInsights();
  const seen = useRef(new Map<string, InsightDetail>());
  const pendingCount = useIsMutating();
  const corrections = useMutationState({
    select: (m) => ({ key: m.state.variables, status: m.state.status }),
  });

  const data = query.data;
  if (data) for (const i of data.insights) if (!seen.current.has(i.key)) seen.current.set(i.key, i);

  const inCache = new Set(data?.insights.map((i) => i.key) ?? []);
  const kept = new Set<string>();
  for (const c of corrections) {
    if (typeof c.key === "string" && (c.status === "pending" || c.status === "success")) kept.add(c.key);
  }

  const cards = [...seen.current.values()]
    .filter((i) => inCache.has(i.key) || kept.has(i.key))
    .map((i) => ({ insight: i, data: toCardData(i), live: inCache.has(i.key) }))
    .filter((c): c is { insight: InsightDetail; data: NonNullable<ReturnType<typeof toCardData>>; live: boolean } =>
      c.data !== null,
    );
  const liveCount = cards.filter((c) => c.live).length;

  const consentError =
    query.error instanceof ApiError && query.error.status === 403 && query.error.detail === "consent_required";

  let body;
  if (consentError) {
    body = null; // the shell shows the consent screen
  } else if (!data && query.isError) {
    body = (
      <Notice
        tone="error"
        action={
          <Button variant="secondary" onClick={() => void query.refetch()}>
            {t("patterns.retry")}
          </Button>
        }
      >
        {t("patterns.error")}
      </Notice>
    );
  } else if (!data && query.fetchStatus === "paused") {
    body = <Notice tone="quiet">{t("patterns.offline")}</Notice>;
  } else if (!data) {
    body = (
      <p role="status" className="flex items-center gap-2 text-base text-ink-muted">
        <QuestionMark className="size-6 shrink-0 motion-safe:animate-pulse" />
        <span>{t("patterns.loading")}</span>
      </p>
    );
  } else {
    const empty = liveCount === 0;
    body = (
      <>
        {cards.length > 0 ? (
          <>
            {liveCount > 0 ? (
              <p role="status" className="text-sm text-ink-muted">
                {t("patterns.count", { count: liveCount })}
              </p>
            ) : null}
            <ul className="space-y-4">
              {cards.map((c) => (
                <li key={c.insight.key}>
                  <InsightCard
                    data={c.data}
                    policyVersion={data.policy_version}
                    asHeading
                    blocked={pendingCount > 0}
                  />
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {empty ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-sunken p-6 text-center">
            <QuestionMark className="size-12 text-ink-muted" />
            {data.policy_version === "unavailable" ? (
              <p className="text-base text-ink">{t("patterns.unavailable")}</p>
            ) : (
              <>
                <h2 className="font-serif text-xl text-ink">{t("patterns.emptyTitle")}</h2>
                <p className="text-base text-ink-muted">{t("patterns.emptyBody")}</p>
              </>
            )}
          </div>
        ) : null}
      </>
    );
  }

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-ink">{t("patterns.title")}</h1>
      <p className="text-base text-ink-muted">{t("patterns.intro")}</p>
      <p className="text-base text-ink-muted">{t("patterns.hint")}</p>
      {body}
    </section>
  );
}
