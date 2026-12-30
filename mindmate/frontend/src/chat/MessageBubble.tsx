import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { formatTime } from "./time";

interface Props {
  children: ReactNode;
  /** ms since epoch; the time is left out when absent. */
  at?: number;
}

/** One message from the user: a compact bubble on the right. The sender and time are announced to screen readers. */
export function MessageBubble({ children, at }: Props) {
  const { t } = useTranslation();
  const time = at ? formatTime(at) : null;
  return (
    <li className="flex flex-col items-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-you px-4 py-2 leading-relaxed text-ink md:max-w-[75%]">
        <span className="sr-only">
          {t("chat.you")}
          {time ? `, ${time}` : ""}:{" "}
        </span>
        <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{children}</p>
      </div>
      {at ? (
        <time
          dateTime={new Date(at).toISOString()}
          aria-hidden="true"
          className="mt-1 text-caption text-ink-muted"
        >
          {time}
        </time>
      ) : null}
    </li>
  );
}
