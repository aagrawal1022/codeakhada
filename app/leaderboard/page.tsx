import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { yesterdayUtc } from "@/lib/challenge/date";
import { LeaderboardSkeleton } from "@/components/ui/skeleton";

export default function LeaderboardIndex() {
  return (
    <Suspense fallback={<LeaderboardSkeleton />}>
      <RedirectToYesterday />
    </Suspense>
  );
}

async function RedirectToYesterday(): Promise<null> {
  // "Today" depends on request time, so this is runtime work, not prerender work.
  await connection();
  redirect(`/leaderboard/${yesterdayUtc()}`);
}
