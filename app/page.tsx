import { Suspense } from "react";
import { connection } from "next/server";
import { buttonClasses } from "@/components/ui/button";
import { ButtonLink, PendingLink } from "@/components/ui/pending-link";
import { TodayCardSkeleton } from "@/components/ui/skeleton";
import { Countdown } from "@/components/ui/countdown";
import { getSession } from "@/lib/auth/session";
import { dayNumber, formatDateLong, nextRolloverUtc, todayUtc } from "@/lib/challenge/date";
import { QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { getParticipation, getPublishedChallenge } from "@/lib/server/challenge";
import { featuredDoubts } from "@/lib/concepts/content";
import { doubtHref } from "@/lib/concepts/schema";

export default function HomePage() {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Daily coding arena</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] sm:text-6xl">
            Five questions.
            <br />
            One attempt.
            <br />
            <span className="text-accent">Every developer, same day.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-fg-muted">
            A new challenge drops at 00:00 UTC: three multiple choice, one code output, one subjective or
            design question. Submit once, then see explanations, your rank and the leaderboard when the
            day closes.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/play" size="lg">
              Play today&apos;s challenge
            </ButtonLink>
            <ButtonLink href="/leaderboard" variant="secondary" size="lg">
              Yesterday&apos;s leaderboard
            </ButtonLink>
          </div>
        </div>
        <Suspense fallback={<TodayCardSkeleton />}>
          <TodayCard />
        </Suspense>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["One challenge daily", "Same questions for everyone, so the leaderboard means something."],
          ["Daily leaderboard", "Score first, time taken breaks ties. Guests are ranked too."],
          ["Four question types", "MCQ, code output, subjective and design, graded fairly."],
          ["Performance insights", "Accuracy by topic, streaks and rank history on your profile."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-card border border-border bg-surface p-5">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-2 text-sm text-fg-muted">{body}</p>
          </div>
        ))}
      </section>

      <LearnByDoubts />

      <section className="rounded-card border border-border bg-bg-elevated p-6 sm:p-8">
        <h2 className="text-2xl font-bold">How a day works</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-3 text-sm">
          {[
            ["00:00 UTC", "A new set of five questions goes live. Everyone sees the same ones."],
            ["Your attempt", "Press Start, answer in any order, submit once. Answers lock on submit."],
            ["Day closes", "Scores, explanations and the leaderboard unlock. Streak counts if you played."],
          ].map(([when, what], i) => (
            <li key={when} className="flex gap-3">
              <span className="font-mono text-accent">0{i + 1}</span>
              <div>
                <p className="font-semibold">{when}</p>
                <p className="mt-1 text-fg-muted">{what}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

async function TodayCard() {
  await connection();
  const date = todayUtc();
  const [challenge, participation, session] = await Promise.all([
    getPublishedChallenge(date),
    getParticipation(date),
    getSession(),
  ]);
  const closesAt = nextRolloverUtc().toISOString();

  return (
    <div className="rounded-card border border-border bg-surface p-6 shadow-[0_0_80px_-30px_var(--accent)]">
      <div className="flex items-center justify-between text-xs text-fg-muted">
        <span>CodeAkhada #{dayNumber(date)}</span>
        <span>{formatDateLong(date)}</span>
      </div>
      {challenge ? (
        <>
          <h2 className="mt-3 text-2xl font-bold">{challenge.title ?? "Today's challenge"}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {challenge.questions.map((q) => (
              <li key={q.id} className="flex items-center justify-between">
                <span className="text-fg-muted">
                  <span className="font-mono mr-2">Q{q.position}</span>
                  {QUESTION_TYPE_LABEL[q.type]} · {q.topic}
                </span>
                <span className="font-semibold text-accent">{q.points}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-sm">
            <span className="text-fg-muted">
              {participation.submitted} submitted · closes in <Countdown target={closesAt} className="text-fg" />
            </span>
            <PendingLink href="/play" className={buttonClasses("primary", "sm")}>
              {session ? "Play" : "Start"}
            </PendingLink>
          </div>
        </>
      ) : (
        <>
          <h2 className="mt-3 text-2xl font-bold">Today&apos;s set is on its way</h2>
          <p className="mt-2 text-sm text-fg-muted">
            Nothing published yet for {formatDateLong(date)}. Next rollover in{" "}
            <Countdown target={closesAt} className="text-fg" />.
          </p>
        </>
      )}
    </div>
  );
}


/** Three doubts from the concept pages. Static: the graph is read from the repo at build time. */
function LearnByDoubts() {
  const picks = featuredDoubts(3);
  if (picks.length === 0) return null;
  return (
    <section aria-labelledby="learn-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Learn by your doubts</p>
          <h2 id="learn-heading" className="mt-2 text-2xl font-bold">
            Concepts answered the way questions actually come
          </h2>
          <p className="mt-2 max-w-xl text-sm text-fg-muted">
            Each concept page carries the doubts people have at every section, answered in place and linked onward.
            Start from one of these.
          </p>
        </div>
        <PendingLink href="/concepts" className={buttonClasses("secondary", "sm")}>
          All concepts
        </PendingLink>
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-3">
        {picks.map(({ concept, doubt }) => (
          <li key={doubt.slug}>
            <PendingLink
              href={doubtHref(concept.slug, doubt.slug)}
              className="block h-full rounded-card border border-border bg-surface p-5 transition-colors hover:border-accent"
            >
              <p className="font-mono text-xs text-fg-muted">
                <span className="text-accent">?</span> {concept.title}
              </p>
              <p className="mt-2 font-semibold leading-snug">{doubt.question}</p>
            </PendingLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
