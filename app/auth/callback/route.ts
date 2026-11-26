import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Exchanges the OAuth code Supabase sends back for a session cookie. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/play";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/play";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
    console.error("exchangeCodeForSession failed", error);
  }
  return NextResponse.redirect(`${origin}/login?error=callback`);
}
