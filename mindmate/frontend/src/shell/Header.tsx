import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router-dom";

import { useAuth } from "../auth/context";
import { MindMateMark } from "../brand/MindMateMark";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { HandHeart, LogOut, Settings } from "../ui/icons";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** Same on every state. Help now is always present; Settings only once the app is ready. */
export function Header({ ready }: { ready: boolean }) {
  const { t } = useTranslation();
  const { status, signOut } = useAuth();
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-raised px-4 py-2 md:px-6">
      <Link to="/" className={`flex min-h-11 items-center gap-2 text-primary ${FOCUS}`}>
        <MindMateMark width={28} height={28} />
        <span className="hidden font-serif text-lg font-semibold min-[24rem]:inline">{t("app.title")}</span>
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <LanguageSwitcher />
        <NavLink
          to="/help"
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-clay bg-clay-tint px-4 text-base font-medium text-ink ${FOCUS}`}
        >
          <HandHeart className="size-5" aria-hidden={true} />
          {t("shell.helpNow")}
        </NavLink>
        {ready && (
          <NavLink
            to="/settings"
            aria-label={t("shell.settings")}
            className={`inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-sunken md:hidden ${FOCUS}`}
          >
            <Settings className="size-5" aria-hidden={true} />
          </NavLink>
        )}
        {status === "signed-in" && (
          <button
            type="button"
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong px-3 text-ink hover:bg-sunken ${FOCUS}`}
            onClick={() => void signOut()}
          >
            <LogOut className="size-5" aria-hidden={true} />
            <span className="max-sm:sr-only">{t("auth.logout")}</span>
          </button>
        )}
      </div>
    </header>
  );
}
