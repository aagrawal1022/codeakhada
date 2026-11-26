import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export interface Session {
  user: User;
  profile: Profile;
}

/**
 * The signed-in user and their profile, or null. Deduplicated per request with
 * React cache so layouts, pages and actions can all call it freely.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) return null;
  return { user, profile };
});

/** For pages: redirect to /login when signed out. */
export async function requireUser(nextPath: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return session;
}

/** For pages: 404-style redirect for non-admins so the admin area is not discoverable. */
export async function requireAdmin(nextPath: string): Promise<Session> {
  const session = await requireUser(nextPath);
  if (!session.profile.is_admin) redirect("/");
  return session;
}

/** For Server Actions: never redirect, return null and let the action report an error. */
export async function getAdminSession(): Promise<Session | null> {
  const session = await getSession();
  return session?.profile.is_admin ? session : null;
}
