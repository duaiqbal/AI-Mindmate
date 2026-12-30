// Publishable values only (URL + anon key). No key is ever hard-coded; when
// either is missing the app runs in "dev" mode with no login.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anonKey);
export const authMode: "dev" | "supabase" = supabaseConfigured ? "supabase" : "dev";

/**
 * Loads supabase-js on demand so it stays out of the entry chunk. Resolves to null in dev
 * mode (not configured), where the library is never downloaded.
 */
export async function loadSupabase() {
  if (!url || !anonKey) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, anonKey);
}
