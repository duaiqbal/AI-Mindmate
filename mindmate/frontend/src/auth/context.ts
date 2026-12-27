import { createContext, useContext } from "react";

export type AuthStatus = "loading" | "signed-out" | "signed-in" | "dev";
export type SignUpResult = "signed-in" | "confirm-email" | "error";

export interface AuthSessionLike {
  access_token: string;
}

/** The small part of the Supabase client the app uses (injectable in tests). */
export interface AuthClientLike {
  auth: {
    getSession(): Promise<{ data: { session: AuthSessionLike | null } }>;
    onAuthStateChange(
      callback: (event: string, session: AuthSessionLike | null) => void,
    ): { data: { subscription: { unsubscribe(): void } } };
    signInWithPassword(credentials: {
      email: string;
      password: string;
    }): Promise<{ error: unknown }>;
    signUp(credentials: {
      email: string;
      password: string;
    }): Promise<{ data: { session: AuthSessionLike | null }; error: unknown }>;
    signOut(): Promise<{ error: unknown }>;
  };
}

export interface AuthContextValue {
  status: AuthStatus;
  accessToken: string | null;
  signIn(email: string, password: string): Promise<boolean>;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signOut(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
