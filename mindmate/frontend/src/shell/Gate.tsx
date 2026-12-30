import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { setConsentRequiredHandler } from "../api/client";
import { CONSENT_KEY, useConsents, useGrantConsent } from "../api/hooks";
import type { ConsentRecord } from "../api/types";
import { useAuth } from "../auth/context";
import { LoginScreen } from "../auth/LoginScreen";
import { ChatScreen } from "../chat/ChatScreen";
import { ChatSessionProvider } from "../chat/session";
import { ConsentScreen } from "../consent/ConsentScreen";
import { DashboardScreen } from "../dashboard/DashboardScreen";
import { HelpScreen } from "../help/HelpScreen";
import { PatternsScreen } from "../insights/PatternsScreen";
import { MemoryScreen } from "../memory/MemoryScreen";
import { CheckInScreen } from "../mood/CheckInScreen";
import { SettingsScreen } from "../settings/SettingsScreen";
import { Notice } from "../ui/Notice";
import { Header } from "./Header";
import { NavBar } from "./NavBar";
import { RouteFocus } from "./RouteFocus";

/** Old paths and the root go to the new ones, in every state. */
const LEGACY: Record<string, string> = {
  "/": "/talk",
  "/chat": "/talk",
  "/mood": "/check-in",
  "/dashboard": "/trends",
};

function Splash() {
  const { t } = useTranslation();
  return <p role="status">{t("auth.loading")}</p>;
}

/** Placeholder: the consent task adds the "Not now" button that shows this. */
function DeclinedView({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-xl">
      <h1 className="mb-3 text-2xl font-semibold text-ink">{t("shell.declinedTitle")}</h1>
      <p className="mb-4 text-ink-muted">{t("shell.declinedBody")}</p>
      <button
        type="button"
        className="min-h-11 rounded-xl bg-primary px-4 text-on-primary"
        onClick={onBack}
      >
        {t("shell.declinedBack")}
      </button>
    </section>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/talk" element={<ChatScreen />} />
      <Route path="/check-in" element={<CheckInScreen />} />
      <Route path="/patterns" element={<PatternsScreen />} />
      <Route path="/trends" element={<DashboardScreen />} />
      <Route path="/memory" element={<MemoryScreen />} />
      <Route path="/settings" element={<SettingsScreen />} />
      <Route path="*" element={<Navigate to="/talk" replace />} />
    </Routes>
  );
}

/**
 * Header, optional developer notice, and the body: splash, login, consent (or its error),
 * declined, or the app. `/help` renders in every state: crisis help is never behind
 * login or consent.
 */
export function Gate() {
  const { t } = useTranslation();
  const { status } = useAuth();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const signedIn = status === "signed-in" || status === "dev";
  const consents = useConsents(signedIn);
  const grant = useGrantConsent();
  const granting = useRef(false);
  const [declined, setDeclined] = useState(false);

  // A 403 consent_required from any call sends the user back to the consent screen.
  useEffect(() => {
    setConsentRequiredHandler(() => qc.setQueryData<ConsentRecord[]>(CONSENT_KEY, []));
    return () => setConsentRequiredHandler(null);
  }, [qc]);

  // Drop cached server data whenever the user is signed out.
  useEffect(() => {
    if (status === "signed-out") qc.removeQueries();
  }, [status, qc]);

  const hasConsent =
    signedIn &&
    consents.data?.some((c) => c.consent_type === "data_processing" && c.revoked_at === null);
  const ready = status !== "loading" && signedIn && Boolean(hasConsent);

  let body;
  let stateKey: string;
  if (pathname === "/help") {
    body = <HelpScreen />;
    stateKey = "help";
  } else if (pathname in LEGACY) {
    return <Navigate to={LEGACY[pathname]} replace />;
  } else if (status === "loading") {
    body = <Splash />;
    stateKey = "loading";
  } else if (status === "signed-out") {
    body = <LoginScreen />;
    stateKey = "login";
  } else if (ready) {
    body = <AppRoutes />;
    stateKey = "app";
  } else if (declined) {
    body = <DeclinedView onBack={() => setDeclined(false)} />;
    stateKey = "declined";
  } else if (consents.isError) {
    stateKey = "consent-error";
    body = (
      <section className="mx-auto max-w-xl">
        <p role="alert" className="mb-3 text-clay">
          {t("consent.error")}
        </p>
        <button
          type="button"
          className="min-h-11 rounded-xl bg-primary px-4 text-on-primary"
          onClick={() => void consents.refetch()}
        >
          {t("chat.retry")}
        </button>
      </section>
    );
  } else if (consents.data === undefined) {
    body = <p role="status">{t("consent.checking")}</p>;
    stateKey = "consent-checking";
  } else {
    stateKey = "consent";
    body = (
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
    );
  }

  // The app navigation shows whenever the user is ready, including on /help.
  // The chat session wraps every state (Help included) so a conversation survives navigation.
  return (
    <ChatSessionProvider>
      <Header ready={ready} />
      {status === "dev" && (
        <div className="px-4 pt-3 md:px-6">
          <Notice tone="quiet" role="note">
            {t("shell.devNotice")}
          </Notice>
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {ready && <NavBar />}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto p-4 outline-none md:p-6">
          {body}
        </main>
      </div>
      <RouteFocus stateKey={stateKey} />
    </ChatSessionProvider>
  );
}
