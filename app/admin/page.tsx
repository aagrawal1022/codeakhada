import Link from "next/link";
import { connection } from "next/server";
import { formatDateLong, todayUtc } from "@/lib/challenge/date";
import { QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { countReadyByType, getGradingFailures, getUpcomingDays } from "@/lib/server/admin-queries";
import { countOpenDoubts } from "@/lib/server/doubt-queries";
import { cn } from "@/lib/utils/format";

export default async function AdminHome() {
  await connection();
  const [days, ready, failures, openDoubts] = await Promise.all([getUpcomingDays(10), countReadyByType(), getGradingFailures(), countOpenDoubts()]);
  const today = todayUtc();

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold">Upcoming days</h1>
        <p className="mt-1 text-sm text-fg-muted">Every day needs 5 questions published before 00:00 UTC.</p>
        <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-surface">
          {days.map((d) => (
            <li key={d.date} className="flex items-center gap-4 px-5 py-3 text-sm">
              <Link href={`/admin/challenges/${d.date}`} className="font-mono hover:text-accent">
                {d.date}
              </Link>
              <span className="text-fg-muted hidden sm:inline">{formatDateLong(d.date)}</span>
              {d.date === today && <span className="text-xs text-accent font-semibold">today</span>}
              <span className="ml-auto text-fg-muted">{d.questionCount}/5</span>
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-xs font-semibold",
                  d.status === "published" && "bg-success/15 text-success",
                  d.status === "draft" && "bg-accent/15 text-accent",
                  d.status === "none" && "bg-danger/15 text-danger",
                )}
              >
                {d.status === "none" ? "missing" : d.status}
              </span>
              {d.submitted > 0 && <span className="text-xs text-fg-faint">{d.submitted} submitted</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-card border border-border bg-surface p-5">
          <h2 className="font-semibold">Ready and unused questions</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {(Object.keys(ready) as (keyof typeof ready)[]).map((type) => (
              <li key={type} className="flex justify-between">
                <span className="text-fg-muted">{QUESTION_TYPE_LABEL[type]}</span>
                <span className={cn("font-mono", ready[type] < 3 && "text-danger")}>{ready[type]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-card border border-border bg-surface p-5">
          <h2 className="font-semibold">Grading</h2>
          <p className="mt-3 text-sm text-fg-muted">
            Failed AI grades: <span className={cn("font-mono", failures > 0 ? "text-danger" : "text-fg")}>{failures}</span>
          </p>
          <p className="mt-2 text-xs text-fg-faint">Retry from the results tooling in milestone 2.</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-5">
          <h2 className="font-semibold">Learner doubts</h2>
          <p className="mt-3 text-sm text-fg-muted">
            Waiting for an answer: <span className={cn("font-mono", openDoubts > 0 ? "text-accent" : "text-fg")}>{openDoubts}</span>
          </p>
          <Link href="/admin/doubts" className="mt-2 inline-block text-xs text-accent hover:text-accent-strong">
            Open the queue →
          </Link>
        </div>
      </section>
    </div>
  );
}
