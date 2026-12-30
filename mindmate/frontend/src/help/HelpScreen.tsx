import { useTranslation } from "react-i18next";

import { loadCrisisResources } from "../api/crisisCache";
import { useCrisisResources } from "../api/hooks";
import { useAuth } from "../auth/context";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { ResourceCard } from "./ResourceCard";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // Both supported languages use the day-first Latin format.
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export function HelpScreen() {
  const { t } = useTranslation();
  const { status } = useAuth();
  const q = useCrisisResources();
  const resources = q.data?.resources;
  const hasList = resources !== undefined;
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  const savedAt = q.isError && hasList ? loadCrisisResources()?.savedAt : undefined;

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-ink">{t("help.title")}</h1>
      <p className="text-ink-muted">{t("help.provenance")}</p>

      {q.isPending && !hasList ? <p role="status">{t("help.loading")}</p> : null}

      {q.isError && !hasList ? (
        <Notice
          tone="error"
          action={
            online ? (
              <Button variant="secondary" onClick={() => void q.refetch()}>
                {t("help.retry")}
              </Button>
            ) : undefined
          }
        >
          {online ? t("help.error") : t("help.offlineNoCache")}
        </Notice>
      ) : null}

      {q.isError && hasList ? (
        <Notice tone="quiet" role="status">
          {savedAt ? t("help.cached", { date: formatDate(savedAt) }) : t("help.error")}
        </Notice>
      ) : null}

      {hasList && resources.length === 0 ? (
        <>
          <p>{t("help.empty")}</p>
          {status === "dev" && !q.isError ? (
            <Notice tone="info" role="note">
              {t("help.devEmpty")}
            </Notice>
          ) : null}
        </>
      ) : null}

      {hasList && resources.length > 0 ? (
        <ul className="space-y-3">
          {resources.map((r) => (
            <li key={r.id}>
              <ResourceCard resource={r} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
