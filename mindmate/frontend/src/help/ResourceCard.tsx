import { useTranslation } from "react-i18next";

import type { CrisisResource } from "../api/types";
import { Card } from "../ui/Card";
import { ExternalLink, Phone } from "../ui/icons";
import { safeWebUrl, telHref } from "./links";

const LINK_BASE = "inline-flex min-h-[44px] items-center gap-2 font-medium underline underline-offset-2 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 ";
const LINK = LINK_BASE + "text-primary focus-visible:outline-primary";
const LINK_CRISIS = LINK_BASE + "text-on-crisis focus-visible:outline-on-crisis";

/**
 * One contact row, shown exactly as people entered it. Adds no contact information of its own.
 * `tone="crisis"` is the plum look used inside a crisis reply; Help now keeps the default.
 */
export function ResourceCard({
  resource,
  headingLevel = 2,
  tone = "default",
}: {
  resource: CrisisResource;
  headingLevel?: 2 | 3;
  tone?: "default" | "crisis";
}) {
  const { t } = useTranslation();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const tel = resource.phone ? telHref(resource.phone) : null;
  const web = resource.url ? safeWebUrl(resource.url) : null;
  const crisis = tone === "crisis";
  const link = crisis ? LINK_CRISIS : LINK;
  const body = (
    <>
      <Heading className={crisis ? "text-lg font-semibold" : "text-lg font-semibold text-ink"}>{resource.name}</Heading>
      {resource.phone ? (
        <p className="mt-2">
          {tel ? (
            <a href={tel} className={link}>
              <Phone className="size-5" aria-hidden={true} />
              <span>
                {t("help.callPrefix")} {resource.phone}
              </span>
            </a>
          ) : (
            <span>{resource.phone}</span>
          )}
        </p>
      ) : null}
      {resource.url ? (
        <p className="mt-2 break-words">
          {web ? (
            <a href={web} target="_blank" rel="noopener noreferrer" className={link}>
              <span>{resource.url}</span>
              <ExternalLink className="size-5" aria-hidden={true} />
            </a>
          ) : (
            <span>{resource.url}</span>
          )}
        </p>
      ) : null}
      {resource.notes ? <p className={crisis ? "mt-2 whitespace-pre-wrap" : "mt-2 whitespace-pre-wrap text-ink-muted"}>{resource.notes}</p> : null}
    </>
  );
  return crisis ? (
    <article className="rounded-2xl border border-crisis-edge bg-crisis-raised p-4 text-on-crisis md:p-5">{body}</article>
  ) : (
    <Card as="article">{body}</Card>
  );
}
