import { useTranslation } from "react-i18next";

import type { CrisisResource } from "../api/types";
import { Card } from "../ui/Card";
import { ExternalLink, Phone } from "../ui/icons";
import { safeWebUrl, telHref } from "./links";

const LINK =
  "inline-flex min-h-[44px] items-center gap-2 font-medium text-primary underline underline-offset-2 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** One contact row, shown exactly as people entered it. Adds no contact information of its own. */
export function ResourceCard({ resource, headingLevel = 2 }: { resource: CrisisResource; headingLevel?: 2 | 3 }) {
  const { t } = useTranslation();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const tel = resource.phone ? telHref(resource.phone) : null;
  const web = resource.url ? safeWebUrl(resource.url) : null;
  return (
    <Card as="article">
      <Heading className="text-lg font-semibold text-ink">{resource.name}</Heading>
      {resource.phone ? (
        <p className="mt-2">
          {tel ? (
            <a href={tel} className={LINK}>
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
            <a href={web} target="_blank" rel="noopener noreferrer" className={LINK}>
              <span>{resource.url}</span>
              <ExternalLink className="size-5" aria-hidden={true} />
            </a>
          ) : (
            <span>{resource.url}</span>
          )}
        </p>
      ) : null}
      {resource.notes ? <p className="mt-2 whitespace-pre-wrap text-ink-muted">{resource.notes}</p> : null}
    </Card>
  );
}
