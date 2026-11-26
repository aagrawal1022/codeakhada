import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

const PROTECTED_PREFIXES = ["/play", "/settings", "/admin"];

/**
 * Refreshes the Supabase session cookie on every request and sends signed-out
 * visitors of protected routes to /login. Pages still re-check the session
 * themselves; this is the fast path, not the security boundary.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not run other code between client creation and getUser(), or sessions may be dropped.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (isProtected && !user) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/login";
    redirect.search = "";
    redirect.searchParams.set("next", pathname);
    return NextResponse.redirect(redirect);
  }

  if (pathname === "/login" && user) {
    const redirect = request.nextUrl.clone();
    const next = request.nextUrl.searchParams.get("next");
    redirect.pathname = next && next.startsWith("/") && !next.startsWith("//") ? next : "/play";
    redirect.search = "";
    return NextResponse.redirect(redirect);
  }

  return response;
}
