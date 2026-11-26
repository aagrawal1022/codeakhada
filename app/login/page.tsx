import type { Metadata } from "next";
import { Suspense } from "react";
import { signInAsGuest, signInWithGoogle } from "@/actions/auth";
import { SubmitButton } from "@/components/ui/submit-button";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  guest: "Could not create a guest session. Please try again.",
  google: "Google sign-in is not available right now.",
  callback: "Sign-in did not complete. Please try again.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="max-w-md mx-auto">
      <h1 className="text-3xl font-bold">Enter the akhada</h1>
      <p className="mt-2 text-fg-muted">
        Five questions a day, same for everyone, one attempt. Results and the leaderboard unlock at
        00:00 UTC.
      </p>
      <Suspense fallback={<LoginForm next="/play" error={null} />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/play";
  const error = typeof params.error === "string" ? (ERRORS[params.error] ?? null) : null;
  return <LoginForm next={next} error={error} />;
}

function LoginForm({ next, error }: { next: string; error: string | null }) {
  return (
    <div className="mt-8 rounded-card border border-border bg-surface p-6 space-y-4">
      {error && (
        <p role="alert" className="text-sm text-danger bg-danger/10 border border-danger/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton size="lg" className="w-full" pendingLabel="Opening Google…">
          <GoogleMark />
          Continue with Google
        </SubmitButton>
      </form>
      <div className="flex items-center gap-3 text-xs text-fg-faint">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <form action={signInAsGuest}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton variant="secondary" size="lg" className="w-full" pendingLabel="Creating your guest seat…">
          Continue as guest
        </SubmitButton>
      </form>
      <p className="text-xs text-fg-faint leading-relaxed">
        Guests get a random handle and appear on the leaderboard. Your history lives in this browser
        until you link Google from Settings.
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
