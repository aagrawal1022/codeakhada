import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HANDLE_RE } from "@/lib/auth/handle";
import { ProfileSkeleton } from "@/components/ui/skeleton";
import { formatDateLong } from "@/lib/challenge/date";
import { getProfileSummary } from "@/lib/server/leaderboard";
import { getCoverage } from "@/lib/server/progress";
import { ordinal } from "@/lib/utils/format";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  return { title: `@${handle}` };
}

export default function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile params={params} />
    </Suspense>
  );
}

async function Profile({ params }: { params: PageProps<"/u/[handle]">["params"] }) {
  const { handle } = await params;
  if (!HANDLE_RE.test(handle)) notFound();
  const profile = await getProfileSummary(handle);
  if (!profile) notFound();
  const coverage = await getCoverage(profile.id);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-4">
        {profile.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatarUrl} alt="" className="h-14 w-14 rounded-full border border-border" referrerPolicy="no-referrer" />
        ) : (
          <div className="grid h-14 w-14 place-items-center rounded-full border border-border bg-surface font-mono text-lg">
            {profile.handle.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold">{profile.displayName ?? `@${profile.handle}`}</h1>
          <p className="font-mono text-sm text-fg-muted">
            @{profile.handle}
            {profile.isGuest && <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-xs">guest</span>}
          </p>
        </div>
      </div>

      <dl className="mt-8 grid grid-cols-3 gap-4">
        {[
          ["Days played", String(profile.daysPlayed)],
          ["Best rank", profile.bestRank ? ordinal(profile.bestRank) : "–"],
          ["Avg score", profile.averageScore !== null ? `${profile.averageScore}/100` : "–"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-card border border-border bg-surface p-4">
            <dt className="text-xs uppercase tracking-wider text-fg-faint">{label}</dt>
            <dd className="mt-1 text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-8" aria-labelledby="learning-heading">
        <h2 id="learning-heading" className="text-sm font-semibold uppercase tracking-wider text-fg-muted">
          Learning
        </h2>
        {coverage.length === 0 ? (
          <p className="mt-3 text-sm text-fg-muted">No concepts published yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-surface text-sm">
            {coverage.map((c) => {
              const pct = Math.round((c.explored / c.total) * 100);
              return (
                <li key={c.slug} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-4">
                    <Link href={`/concepts/${c.slug}`} className="font-semibold hover:text-accent">
                      {c.title}
                    </Link>
                    <span className="font-mono text-xs text-fg-muted">
                      {c.explored} of {c.total} doubts explored
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg-elevated" role="progressbar" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.explored} aria-label={`${c.title} coverage`}>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted">History</h2>
        {profile.history.length === 0 ? (
          <p className="mt-3 text-sm text-fg-muted">No closed days yet. Results appear here the day after playing.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-surface text-sm">
            {profile.history.map((h) => (
              <li key={h.date} className="flex items-center justify-between px-4 py-2.5">
                <Link href={`/leaderboard/${h.date}`} className="hover:text-accent">
                  {formatDateLong(h.date)}
                </Link>
                <span className="font-mono text-fg-muted">
                  {h.score ?? "–"} pts · {h.rank ? ordinal(h.rank) : "–"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
