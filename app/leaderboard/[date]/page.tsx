import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { Countdown } from "@/components/ui/countdown";
import { PendingLink } from "@/components/ui/pending-link";
import { LeaderboardSkeleton } from "@/components/ui/skeleton";
import { getSession } from "@/lib/auth/session";
import {
  addDays,
  dayNumber,
  formatDateLong,
  isChallengeClosed,
  isChallengeInFuture,
  isValidDateParam,
  nextRolloverUtc,
} from "@/lib/challenge/date";
import { getLeaderboard } from "@/lib/server/leaderboard";
import { cn, formatDurationShort } from "@/lib/utils/format";

export async function generateMetadata({ params }: PageProps<"/leaderboard/[date]">): Promise<Metadata> {
  const { date } = await params;
  return { title: `Leaderboard ${date}` };
}

export default function LeaderboardPage({ params }: PageProps<"/leaderboard/[date]">) {
  return (
    <Suspense fallback={<LeaderboardSkeleton />}>
      <Board params={params} />
    </Suspense>
  );
}

async function Board({ params }: { params: PageProps<"/leaderboard/[date]">["params"] }) {
  const { date } = await params;
  if (!isValidDateParam(date)) notFound();
  await connection();
  if (isChallengeInFuture(date)) notFound();
  const closed = isChallengeClosed(date);
  const [rows, session] = await Promise.all([closed ? getLeaderboard(date) : Promise.resolve([]), getSession()]);
  const me = session?.user.id;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <PendingLink href={`/leaderboard/${addDays(date, -1)}`} className="inline-flex items-center gap-2 text-fg-muted hover:text-fg" aria-label="Previous day">
          ← {addDays(date, -1)}
        </PendingLink>
        <div className="text-center">
          <p className="text-xs text-fg-muted">CodeAkhada #{dayNumber(date)}</p>
          <h1 className="text-2xl font-bold">{formatDateLong(date)}</h1>
        </div>
        {closed ? (
          <PendingLink href={`/leaderboard/${addDays(date, 1)}`} className="inline-flex items-center gap-2 text-fg-muted hover:text-fg" aria-label="Next day">
            {addDays(date, 1)} →
          </PendingLink>
        ) : (
          <span className="w-24" />
        )}
      </div>

      {!closed ? (
        <div className="mt-8 rounded-card border border-border bg-surface p-8 text-center">
          <p className="text-fg-muted">This day is still open. The leaderboard unlocks in</p>
          <Countdown target={nextRolloverUtc().toISOString()} className="mt-2 block text-4xl font-semibold" />
          <PendingLink href="/play" className="mt-4 inline-flex items-center gap-2 text-accent hover:text-accent-strong">
            Play today&apos;s challenge →
          </PendingLink>
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-8 rounded-card border border-border bg-surface p-8 text-center text-fg-muted">
          No submissions for this day.
        </div>
      ) : (
        <table className="mt-6 w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-fg-faint">
            <tr>
              <th className="py-2 pr-3 font-medium">#</th>
              <th className="py-2 pr-3 font-medium">Player</th>
              <th className="py-2 pr-3 text-right font-medium">Score</th>
              <th className="py-2 text-right font-medium">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.user_id} className={cn(r.user_id === me && "bg-accent/10")}>
                <td className="py-2.5 pr-3 font-mono text-fg-muted">{r.rank}</td>
                <td className="py-2.5 pr-3">
                  <Link href={`/u/${r.handle}`} className="hover:text-accent">
                    {r.display_name ?? `@${r.handle}`}
                    {r.display_name && <span className="ml-2 font-mono text-xs text-fg-faint">@{r.handle}</span>}
                  </Link>
                  {r.grading_status !== "graded" && (
                    <span className="ml-2 text-xs text-fg-faint" title="AI grading still in progress">
                      grading…
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-3 text-right font-mono font-semibold">{r.total_score}</td>
                <td className="py-2.5 text-right font-mono text-fg-muted">{formatDurationShort(r.time_taken_ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
