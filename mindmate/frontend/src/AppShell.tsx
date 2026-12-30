import { useTranslation } from "react-i18next";

import { useHtmlDirection } from "./i18n/useHtmlDirection";
import { Gate } from "./shell/Gate";
import { useTheme } from "./theme/useTheme";

/** Skip link first, then the gate (header, notices, navigation, `main#main`). */
export default function AppShell() {
  useHtmlDirection();
  useTheme();
  const { t } = useTranslation();
  return (
    <div className="flex h-dvh flex-col bg-paper text-ink">
      <a
        href="#main"
        onClick={(e) => {
          // A hash link would change the router location; focus the target instead.
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-xl focus:bg-raised focus:px-4 focus:py-3 focus:text-ink focus:outline-2 focus:outline-primary"
      >
        {t("shell.skip")}
      </a>
      <Gate />
    </div>
  );
}
