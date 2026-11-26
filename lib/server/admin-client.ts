import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";
import { serverEnv } from "./env";

let client: SupabaseClient<Database> | null = null;

/**
 * Service-role client. Bypasses RLS. Only call it after the Server Action has
 * verified the session (and is_admin where relevant) with lib/auth/session.
 */
export function adminClient(): SupabaseClient<Database> {
  if (client) return client;
  const { url } = supabaseEnv();
  const { serviceRoleKey } = serverEnv();
  client = createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
