import type { ReactNode } from "react";
import { m } from "framer-motion";
import { useTranslation } from "react-i18next";

import { MindMateMark } from "../brand/MindMateMark";
import { useMotionPresets } from "../motion/presets";
import { formatTime } from "./time";

interface Props {
  children: ReactNode;
  /** ms since epoch; the opener has none. */
  at?: number;
  /** Shown under the text (for example "Why this reply?"). */
  footer?: ReactNode;
}

/** One message from MindMate: open serif text with the mark in the gutter, no bubble. */
export function AssistantMessage({ children, at, footer }: Props) {
  const { t } = useTranslation();
  const { messageEntry } = useMotionPresets();
  const time = at ? formatTime(at) : null;
  return (
    <m.li
      className="flex gap-3 md:border-l md:border-clay-soft/40 md:pl-3"
      variants={messageEntry}
      initial="hidden"
      animate="visible"
    >
      <MindMateMark width={16} height={16} className="mt-1.5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="font-serif text-lg leading-relaxed text-ink">
          <span className="sr-only">
            {t("chat.mindmate")}
            {time ? `, ${time}` : ""}:{" "}
          </span>
          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{children}</p>
        </div>
        {at ? (
          <time
            dateTime={new Date(at).toISOString()}
            aria-hidden="true"
            className="mt-1 block text-caption text-ink-muted"
          >
            {time}
          </time>
        ) : null}
        {footer}
      </div>
    </m.li>
  );
}
