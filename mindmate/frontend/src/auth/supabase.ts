import { createClient } from "@supabase/supabase-js";

// Publishable values only (URL + anon key). No key is ever hard-coded; when
// either is missing the app runs in "dev" mode with no login.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;
export const authMode: "dev" | "supabase" = supabase ? "supabase" : "dev";
