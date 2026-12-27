import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { setConsentRequiredHandler } from "./api/client";
import { CONSENT_KEY, useConsents, useGrantConsent } from "./api/hooks";
import type { ConsentRecord } from "./api/types";
import { useAuth } from "./auth/context";
import { LoginScreen } from "./auth/LoginScreen";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";

import { ConsentScreen } from "./consent/ConsentScreen";
import { ChatScreen } from "./chat/ChatScreen";
import { MoodScreen } from "./mood/MoodScreen";
import { DashboardScreen } from "./dashboard/DashboardScreen";
import { MemoryScreen } from "./memory/MemoryScreen";
import { SettingsScreen } from "./settings/SettingsScreen";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useHtmlDirection } from "./i18n/useHtmlDirection";

const NAV = [
  { to: "/chat", key: "nav.chat" },
  { to: "/mood", key: "nav.mood" },
  { to: "/dashboard", key: "nav.dashboard" },
  { to: "/memory", key: "nav.memory" },
  { to: "/settings", key: "nav.settings" },
] as const;

function DevBanner() {
  const { t } = useTranslation();
  return (
    <p role="note" className="bg-sand px-6 py-1 text-sm text-ink">
      {t("auth.devBanner")}
    </p>
  );
}

export default function AppShell() {
  useHtmlDirection();
  const { t } = useTranslation();
  const { status, signOut } = useAuth();
  const qc = useQueryClient();
  const signedIn = status === "signed-in" || status === "dev";
  const consents = useConsents(signedIn);
  const grant = useGrantConsent();
  const granting = useRef(false);

  // A 403 consent_required from any call sends the user back to the consent screen.
  useEffect(() => {
    setConsentRequiredHandler(() => qc.setQueryData<ConsentRecord[]>(CONSENT_KEY, []));
    return () => setConsentRequiredHandler(null);
  }, [qc]);

  // Drop cached server data whenever the user is signed out.
  useEffect(() => {
    if (status === "signed-out") qc.removeQueries();
  }, [status, qc]);

  const banner = status === "dev" ? <DevBanner /> : null;

  if (status === "loading") {
    return (
      <main className="min-h-screen bg-bg p-6">
        <p role="status">{t("auth.loading")}</p>
      </main>
    );
  }

  if (status === "signed-out") {
    return (
      <div className="min-h-screen bg-bg">
        <main className="p-6">
          <LoginScreen />
        </main>
      </div>
    );
  }

  const hasConsent = consents.data?.some(
    (c) => c.consent_type === "data_processing" && c.revoked_at === null,
  );

  if (!hasConsent) {
    return (
      <div className="min-h-screen bg-bg">
        {banner}
        <main className="p-6">
          {consents.isError ? (
            <section className="mx-auto max-w-xl">
              <p role="alert" className="mb-3 text-accent">
                {t("consent.error")}
              </p>
              <button
                type="button"
                className="rounded-md bg-primary px-4 py-2 text-surface"
                onClick={() => void consents.refetch()}
              >
                {t("chat.retry")}
              </button>
            </section>
          ) : consents.data === undefined ? (
            <p role="status">{t("consent.checking")}</p>
          ) : (
            <ConsentScreen
              pending={grant.isPending}
              failed={grant.isError}
              onConsent={() => {
                if (granting.current) return; // one POST per click burst
                granting.current = true;
                grant.mutate(undefined, {
                  onSettled: () => {
                    granting.current = false;
                  },
                });
              }}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      {banner}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sand bg-surface px-6 py-3">
        <span className="text-lg font-semibold text-primary">{t("app.title")}</span>
        <nav className="flex gap-3" aria-label="Primary">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                isActive ? "font-semibold text-primary" : "text-ink-muted"
              }
            >
              {t(n.key)}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          {status === "signed-in" && (
            <button
              type="button"
              className="rounded-md border border-sand px-3 py-1 text-ink"
              onClick={() => void signOut()}
            >
              {t("auth.logout")}
            </button>
          )}
        </div>
      </header>
      <main className="p-6">
        <Routes>
          <Route path="/" element={<Navigate to="/chat" replace />} />
          <Route path="/chat" element={<ChatScreen />} />
          <Route path="/mood" element={<MoodScreen />} />
          <Route path="/dashboard" element={<DashboardScreen />} />
          <Route path="/memory" element={<MemoryScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
        </Routes>
      </main>
    </div>
  );
}