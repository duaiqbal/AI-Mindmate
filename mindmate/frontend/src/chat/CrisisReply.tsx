import { m } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import type { ChatReply } from "../api/types";
import { ResourceCard } from "../help/ResourceCard";
import { HandHeart } from "../ui/icons";

/** Fade only: no movement, no pulse. Reduced motion needs nothing more. */
const FADE = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.32 } },
};

/**
 * The crisis reply. Shows the text and contacts exactly as received and nothing else:
 * no insight cards, no "Why this reply?". The log announces it politely; focus stays put.
 */
export function CrisisReply({ reply }: { reply: ChatReply }) {
  const { t } = useTranslation();
  const message = reply.crisis?.message ?? reply.reply;
  const resources = reply.crisis?.resources ?? [];
  return (
    <m.li variants={FADE} initial="hidden" animate="visible">
      <div className="rounded-2xl border border-crisis-edge bg-crisis p-4 text-on-crisis md:p-5">
        <p className="flex items-center gap-2 text-base font-semibold">
          <HandHeart className="size-5" aria-hidden={true} />
          <span>{t("crisis.label")}</span>
        </p>
        <p className="mt-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message}</p>
        {resources.length > 0 ? (
          <div className="mt-4 space-y-3">
            {resources.map((r) => (
              <ResourceCard key={r.id} resource={r} tone="crisis" headingLevel={3} />
            ))}
          </div>
        ) : null}
        <p className="mt-4">
          <Link
            to="/help"
            className="inline-flex min-h-[44px] items-center font-medium text-on-crisis underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-crisis"
          >
            {t("crisis.openHelp")}
          </Link>
        </p>
      </div>
    </m.li>
  );
}
