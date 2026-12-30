import { Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { setConsentRequiredHandler } from "../api/client";
import { CONSENT_KEY, useConsents, useGrantConsent } from "../api/hooks";
import type { ConsentRecord } from "../api/types";
import { useAuth } from "../auth/context";
import { LoginScreen } from "../auth/LoginScreen";
import { ChatSessionProvider } from "../chat/session";
import { ConsentDeclined } from "../consent/ConsentDeclined";
import { ConsentScreen } from "../consent/ConsentScreen";
import { HelpScreen } from "../help/HelpScreen";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";
import { Header } from "./Header";
import { NavBar } from "./NavBar";
import { RouteFocus } from "./RouteFocus";
import {
  ChatScreen,
  CheckInScreen,
  MemoryScreen,
  PatternsScreen,
  SettingsScreen,
  TrendsScreen,
} from "./routes";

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

/** Quiet placeholder with a fixed minimum height, so the page does not jump when a screen arrives. */
function ScreenFallback() {
  const { t } = useTranslation();
  return (
    <div className="min-h-[60dvh]" aria-busy="true">
      <p role="status" className="text-ink-muted">
        {t("auth.loading")}
      </p>
    </div>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<ScreenFallback />}>
      <Routes>
      <Route path="/talk" element={<ChatScreen />} />
      <Route path="/check-in" element={<CheckInScreen />} />
      <Route path="/patterns" element={<PatternsScreen />} />
      <Route path="/trends" element={<TrendsScreen />} />
      <Route path="/memory" element={<MemoryScreen />} />
      <Route path="/settings" element={<SettingsScreen />} />
      <Route path="*" element={<Navigate to="/talk" replace />} />
      </Routes>
    </Suspense>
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
    body = <ConsentDeclined onReadAgain={() => setDeclined(false)} />;
    stateKey = "declined";
  } else if (consents.isError) {
    stateKey = "consent-error";
    body = (
      <section className="mx-auto max-w-xl">
        <div className="mb-3">
          <Notice tone="error" role="alert">
            {t("consent.loadError")}
          </Notice>
        </div>
        <Button onClick={() => void consents.refetch()}>{t("chat.retry")}</Button>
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
        onDecline={() => setDeclined(true)}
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
        <main id="main" tabIndex={-1} className="relative min-w-0 flex-1 overflow-y-auto p-4 outline-none md:p-6">
          {body}
        </main>
      </div>
      <RouteFocus stateKey={stateKey} />
    </ChatSessionProvider>
  );
}
