import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";

import { MoodShape } from "../brand/MoodShape";
import { QuestionMark } from "../brand/QuestionMark";
import { cx } from "../ui/cx";
import { Bookmark, ChartLine, MessageCircle, Settings } from "../ui/icons";

interface Item {
  to: string;
  key: string;
  icon: ReactNode;
  /** Settings sits in the header on phones; the rail from md lists it too. */
  railOnly?: boolean;
}

const ICON = "size-6";

const ITEMS: Item[] = [
  { to: "/talk", key: "nav.talk", icon: <MessageCircle className={ICON} aria-hidden={true} /> },
  { to: "/check-in", key: "nav.checkIn", icon: <MoodShape level={3} className={ICON} /> },
  { to: "/patterns", key: "nav.patterns", icon: <QuestionMark className={ICON} /> },
  { to: "/trends", key: "nav.trends", icon: <ChartLine className={ICON} aria-hidden={true} /> },
  { to: "/memory", key: "nav.memory", icon: <Bookmark className={ICON} aria-hidden={true} /> },
  { to: "/settings", key: "nav.settings", icon: <Settings className={ICON} aria-hidden={true} />, railOnly: true },
];

/** Bottom bar below md, left rail from md. Active state: bar + weight + filled icon background. */
export function NavBar() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t("shell.navLabel")}
      className="order-last border-t border-line bg-raised pb-[env(safe-area-inset-bottom)] md:order-first md:w-56 md:shrink-0 md:border-t-0 md:border-r"
    >
      <ul className="flex md:flex-col md:gap-1 md:p-3">
        {ITEMS.map((item) => (
          <li key={item.to} className={cx("min-w-0 flex-1 md:flex-none", item.railOnly && "max-md:hidden")}>
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                cx(
                  "relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center text-caption [overflow-wrap:anywhere]",
                  "md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-base",
                  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary",
                  isActive
                    ? "font-semibold text-primary"
                    : "text-ink-muted hover:bg-sunken",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 top-0 h-[3px] rounded-full bg-primary md:inset-x-auto md:left-0 md:top-2 md:h-[calc(100%-1rem)] md:w-[3px]"
                    />
                  )}
                  <span className={cx("rounded-full px-3 py-0.5 md:p-0", isActive && "bg-sunken md:bg-transparent")}>
                    {item.icon}
                  </span>
                  <span>{t(item.key)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
