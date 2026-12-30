import { useTranslation } from "react-i18next";

import type { ChatReply } from "../api/types";
import { Disclosure } from "../ui/Disclosure";
import { explainReply } from "./explain";

/** "Why this reply?" under an assistant reply. Not shown for crisis replies. */
export function WhyThisReply({ reply }: { reply: ChatReply }) {
  const { t } = useTranslation();
  if (reply.is_crisis) return null;
  const lines = explainReply(reply);
  if (lines.length === 0) return null;

  return (
    <div className="mt-1 text-sm text-ink-muted">
      <Disclosure summary={t("why.toggle")}>
        <ul className="space-y-2">
          {lines.map((line) => (
            <li key={line.key}>
              {line.params?.feelingKey
                ? t(line.key, { feeling: t(line.params.feelingKey) })
                : t(line.key)}
            </li>
          ))}
        </ul>
      </Disclosure>
    </div>
  );
}
