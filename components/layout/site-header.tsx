import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getSession } from "@/lib/auth/session";
import { signOut } from "@/actions/auth";
import { buttonClasses } from "@/components/ui/button";
import { PendingLink } from "@/components/ui/pending-link";
import { SubmitButton } from "@/components/ui/submit-button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <Link href="/" className="font-display font-bold text-lg tracking-tight">
          Code<span className="text-accent">Akhada</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2 text-sm">
          <PendingLink href="/play" className={buttonClasses("ghost", "sm", "hidden sm:inline-flex")}>
            Play
          </PendingLink>
          <PendingLink href="/concepts" className={buttonClasses("ghost", "sm")}>
            Learn
          </PendingLink>
          {/* Learn stays at every width; Play and Leaderboard are one tap away on the home page, so they yield on phones. */}
          <PendingLink href="/leaderboard" className={buttonClasses("ghost", "sm", "hidden sm:inline-flex")}>
            Leaderboard
          </PendingLink>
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
      <PendingLink href="/login" className={buttonClasses("secondary", "sm")}>
        Sign in
      </PendingLink>
    );
  }
  const { profile } = session;
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {profile.is_admin && (
        <PendingLink href="/admin" className={buttonClasses("ghost", "sm")}>
          Admin
        </PendingLink>
      )}
      <Link
        href={`/u/${profile.handle}`}
        className="hidden sm:inline-flex items-center h-9 px-3 rounded-xl text-fg-muted hover:text-fg hover:bg-surface font-mono text-xs"
        title={profile.is_guest ? "Guest account" : undefined}
      >
        @{profile.handle}
      </Link>
      <form action={signOut}>
        <SubmitButton variant="ghost" size="sm" pendingLabel="Signing out">
          Sign out
        </SubmitButton>
      </form>
    </div>
  );
}
