import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getSession } from "@/lib/auth/session";
import { signOut } from "@/actions/auth";
import { buttonClasses } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <Link href="/" className="font-display font-bold text-lg tracking-tight">
          Code<span className="text-accent">Akhada</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2 text-sm">
          <Link href="/play" className={buttonClasses("ghost", "sm", "hidden sm:inline-flex")}>
            Play
          </Link>
          <Link href="/leaderboard" className={buttonClasses("ghost", "sm")}>
            Leaderboard
          </Link>
          <Suspense fallback={<span className="w-20 h-9" aria-hidden />}>
            <UserMenu />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

async function UserMenu() {
  await connection();
  const session = await getSession();
  if (!session) {
    return (
      <Link href="/login" className={buttonClasses("secondary", "sm")}>
        Sign in
      </Link>
    );
  }
  const { profile } = session;
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {profile.is_admin && (
        <Link href="/admin" className={buttonClasses("ghost", "sm")}>
          Admin
        </Link>
      )}
      <Link
        href={`/u/${profile.handle}`}
        className="hidden sm:inline-flex items-center h-9 px-3 rounded-xl text-fg-muted hover:text-fg hover:bg-surface font-mono text-xs"
        title={profile.is_guest ? "Guest account" : undefined}
      >
        @{profile.handle}
      </Link>
      <form action={signOut}>
        <button type="submit" className={buttonClasses("ghost", "sm")}>
          Sign out
        </button>
      </form>
    </div>
  );
}
