import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { autoComposeChallenge, composeChallenge, publishChallenge, unpublishChallenge } from "@/actions/admin/challenges";
import { ChallengeComposer } from "@/components/admin/challenge-composer";
import { addDays, formatDateLong, isValidDateParam, todayUtc } from "@/lib/challenge/date";
import { getComposerData } from "@/lib/server/admin-queries";

export default async function ComposeDayPage({ params }: PageProps<"/admin/challenges/[date]">) {
  await connection();
  const { date } = await params;
  if (!isValidDateParam(date)) notFound();
  const data = await getComposerData(date);
  const today = todayUtc();
  const locked = date < today && data.status === "published";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/admin/challenges/${addDays(date, -1)}`} className="text-fg-muted hover:text-fg" aria-label="Previous day">
          ←
        </Link>
        <h1 className="text-2xl font-bold">
          {formatDateLong(date)} <span className="font-mono text-base text-fg-muted">{date}</span>
        </h1>
        <Link href={`/admin/challenges/${addDays(date, 1)}`} className="text-fg-muted hover:text-fg" aria-label="Next day">
          →
        </Link>
        {date === today && <span className="text-xs font-semibold text-accent">today</span>}
        {locked && <span className="text-xs text-fg-muted">closed, read only</span>}
        <Link href={`/admin/challenges/${date}/preview`} className="ml-auto text-sm text-fg-muted hover:text-fg">
          Preview as player →
        </Link>
      </div>
      <div className="mt-6">
        <ChallengeComposer
          date={date}
          status={data.status}
          title={data.title}
          selected={data.selected}
          pool={data.pool}
          locked={locked}
          actions={{
            compose: composeChallenge,
            autoCompose: autoComposeChallenge,
            publish: publishChallenge,
            unpublish: unpublishChallenge,
          }}
        />
      </div>
    </div>
  );
}
