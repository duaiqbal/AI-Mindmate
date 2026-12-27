import type { AuthClientLike, AuthSessionLike } from "./context";

/** In-memory auth client for tests. Never talks to Supabase. */
export function createFakeAuthClient(initial: AuthSessionLike | null = null) {
  let session = initial;
  const listeners = new Set<(event: string, s: AuthSessionLike | null) => void>();
  const emit = (event: string) => listeners.forEach((l) => l(event, session));
  const calls = { signIn: 0, signUp: 0, signOut: 0 };

  const client: AuthClientLike = {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: (cb) => {
        listeners.add(cb);
        return { data: { subscription: { unsubscribe: () => void listeners.delete(cb) } } };
      },
      signInWithPassword: async ({ password }) => {
        calls.signIn += 1;
        if (password === "wrong-password") return { error: new Error("invalid") };
        session = { access_token: "fake-token" };
        emit("SIGNED_IN");
        return { error: null };
      },
      signUp: async () => {
        calls.signUp += 1;
        session = { access_token: "fake-token" };
        emit("SIGNED_IN");
        return { data: { session }, error: null };
      },
      signOut: async () => {
        calls.signOut += 1;
        session = null;
        emit("SIGNED_OUT");
        return { error: null };
      },
    },
  };
  return { client, calls };
}
