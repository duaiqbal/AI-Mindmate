import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { MindMateMark } from "../brand/MindMateMark";

export const SLOW_AFTER_MS = 12000;

/** Shown while a reply is on its way. Sits outside the log so it is not announced twice. */
export function Thinking() {
  const { t } = useTranslation();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <div role="status" className="flex gap-3 py-2 text-ink-muted">
      <MindMateMark width={16} height={16} className="mm-breathe mt-1 shrink-0 text-primary" />
      <p>
        {t("chat.thinking")}
        {slow ? <span className="mt-1 block text-sm">{t("chat.slow")}</span> : null}
      </p>
    </div>
  );
}
