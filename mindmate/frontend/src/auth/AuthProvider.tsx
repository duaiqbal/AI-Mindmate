import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { setTokenGetter, setUnauthorizedHandler } from "../api/client";
import {
  AuthContext,
  type AuthClientLike,
  type AuthContextValue,
  type AuthSessionLike,
  type AuthStatus,
} from "./context";
import { supabase } from "./supabase";

interface Props {
  children: ReactNode;
  /**
   * Auth client. Omit to use the real Supabase client (or dev mode when it is
   * not configured). Pass `null` to force dev mode. Tests pass a fake.
   */
  client?: AuthClientLike | null;
}

export function AuthProvider({ children, client }: Props) {
  const active: AuthClientLike | null =
    client === undefined ? (supabase as AuthClientLike | null) : client;
  const [status, setStatus] = useState<AuthStatus>(active ? "loading" : "dev");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const apply = useCallback((session: AuthSessionLike | null) => {
    tokenRef.current = session?.access_token ?? null;
    setAccessToken(tokenRef.current);
    setStatus(session ? "signed-in" : "signed-out");
  }, []);

  const signOut = useCallback(async () => {
    if (!active) return; // dev mode: nothing to sign out of
    try {
      await active.auth.signOut();
    } finally {
      apply(null);
    }
  }, [active, apply]);

  useEffect(() => {
    setTokenGetter(() => tokenRef.current);
    return () => setTokenGetter(null);
  }, []);

  useEffect(() => {
    // A 401 means the token is missing, expired or invalid: back to login.
    setUnauthorizedHandler(() => void signOut());
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void active.auth.getSession().then(({ data }) => {
      if (!cancelled) apply(data.session);
    });
    const { data } = active.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) apply(session);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [active, apply]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      accessToken,
      signOut,
      signIn: async (email, password) => {
        if (!active) return false;
        const { error } = await active.auth.signInWithPassword({ email, password });
        return !error;
      },
      signUp: async (email, password) => {
        if (!active) return "error";
        const { data, error } = await active.auth.signUp({ email, password });
        if (error) return "error";
        if (data.session) {
          apply(data.session);
          return "signed-in";
        }
        return "confirm-email";
      },
    }),
    [status, accessToken, signOut, active, apply],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
