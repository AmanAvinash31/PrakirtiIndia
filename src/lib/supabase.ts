import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? "https://vwzjbzfqpgzydbgiztmh.supabase.co";
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "sb_publishable_0qqdFqFXaEvN3zI1UejAFg_Rmo7k4HL";

// Publishable keys are designed for browser use. Database permissions and RLS
// remain the security boundary; never put a service-role/secret key here.
export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
