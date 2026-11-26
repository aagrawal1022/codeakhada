"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function safeNext(value: FormDataEntryValue | null, fallback = "/play"): string {
  if (typeof value !== "string") return fallback;
  return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function siteOrigin(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}

/** Anonymous Supabase session. The DB trigger creates a profile with a random handle. */
export async function signInAsGuest(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error("signInAnonymously failed", error);
    redirect(`/login?error=guest&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

/** Starts the Google OAuth flow. Supabase redirects back to /auth/callback. */
export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error || !data.url) {
    console.error("signInWithOAuth failed", error);
    redirect(`/login?error=google&next=${encodeURIComponent(next)}`);
  }
  redirect(data.url);
}

/**
 * Upgrades a guest to a Google account, keeping the same user id and history.
 * Requires enable_manual_linking in the Supabase auth config.
 */
export async function linkGoogleAccount() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: { redirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent("/settings?linked=1")}` },
  });
  if (error || !data.url) {
    console.error("linkIdentity failed", error);
    redirect("/settings?error=link");
  }
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
