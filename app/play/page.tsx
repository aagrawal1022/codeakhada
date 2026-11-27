import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { startChallengeForm, saveDraftAnswer, submitChallenge } from "@/actions/challenge";
import { ChallengeRunner } from "@/components/challenge/challenge-runner";
import { PracticeBacklink } from "@/components/concepts/practice-backlink";
import { QuestionCard } from "@/components/challenge/question-card";
import { ButtonLink } from "@/components/ui/pending-link";
import { PlaySkeleton } from "@/components/ui/skeleton";
import { SubmitButton } from "@/components/ui/submit-button";
import { Countdown } from "@/components/ui/countdown";
import { requireUser } from "@/lib/auth/session";
import { dayNumber, formatDateLong, nextRolloverUtc, todayUtc, yesterdayUtc } from "@/lib/challenge/date";
import { QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { getParticipation, getPublishedChallenge, getSubmission } from "@/lib/server/challenge";
import { formatDurationShort } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Today's challenge" };

export default function PlayPage() {
  return (
    <Suspense fallback={<PlaySkeleton />}>
      <Play />
    </Suspense>
  );
}

async function Play() {
  await connection();
  const session = await requireUser("/play");
  const date = todayUtc();
  const closesAt = nextRolloverUtc().toISOString();
  const [challenge, submission, participation] = await Promise.all([
    getPublishedChallenge(date),
    getSubmission(session.user.id, date),
    getParticipation(date),
  ]);

  if (!challenge) {
    return (
      <EmptyState
        title="No challenge yet today"
        body="Today's set has not been published. Check back soon, or see how yesterday went."
        date={date}
      />
    );
  }

  if (submission?.submittedAt) {
    return (
      <section className="max-w-xl mx-auto text-center">
        <p className="text-sm text-fg-muted">CodeAkhada #{dayNumber(date)} · {formatDateLong(date)}</p>
        <h1 className="mt-2 text-3xl font-bold">Answers locked in</h1>
        <p className="mt-3 text-fg-muted">
          You finished in {formatDurationShort(submission.timeTakenMs)}. Scores, explanations and the
          leaderboard unlock when the day closes.
        </p>
        <div className="mt-8 rounded-card border border-border bg-surface p-6">
          <p className="text-xs uppercase tracking-wider text-fg-faint">Results in</p>
          <Countdown target={closesAt} className="mt-1 block text-4xl font-semibold" />
          <p className="mt-3 text-sm text-fg-muted">
            {participation.submitted} {participation.submitted === 1 ? "player has" : "players have"} submitted so far.
          </p>
        </div>
        {challenge.questions.some((q) => q.conceptSlug) && (
          <section className="mt-6 rounded-card border border-border bg-bg-elevated p-5 text-left text-sm" aria-labelledby="behind-heading">
            <h2 id="behind-heading" className="font-semibold">
              While you wait: the concepts behind today&apos;s questions
            </h2>
            <ul className="mt-3 space-y-2">
              {challenge.questions
                .filter((q) => q.conceptSlug)
                .map((q) => (
                  <li key={q.id} className="flex gap-3">
                    <span className="font-mono text-xs text-fg-muted pt-0.5">Q{q.position}</span>
                    <PracticeBacklink conceptSlug={q.conceptSlug} doubtSlug={q.doubtSlug} />
                  </li>
                ))}
            </ul>
          </section>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <ButtonLink href={`/leaderboard/${yesterdayUtc()}`} variant="secondary">
            Yesterday&apos;s leaderboard
          </ButtonLink>
        </div>
      </section>
    );
  }

  if (!submission) {
    return (
      <section className="max-w-xl mx-auto">
        <p className="text-sm text-fg-muted">CodeAkhada #{dayNumber(date)} · {formatDateLong(date)}</p>
        <h1 className="mt-2 text-3xl font-bold">{challenge.title ?? "Today's challenge"}</h1>
        <p className="mt-3 text-fg-muted">
          {challenge.questions.length} questions, {challenge.totalPoints} points. Your timer starts when
          you press Start and stops when you submit. One attempt only.
        </p>
        <ul className="mt-6 divide-y divide-border rounded-card border border-border bg-surface">
          {challenge.questions.map((q) => (
            <li key={q.id} className="flex items-center justify-between px-5 py-3 text-sm">
              <span>
                <span className="font-mono text-fg-muted mr-3">Q{q.position}</span>
                {QUESTION_TYPE_LABEL[q.type]} · {q.topic}
              </span>
              <span className="font-semibold text-accent">{q.points} pts</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-fg-muted">
            Closes in <Countdown target={closesAt} className="text-fg" />
          </p>
          <form action={startChallengeForm}>
            <SubmitButton size="lg" pendingLabel="Starting your timer…">
              Start the challenge
            </SubmitButton>
          </form>
        </div>
      </section>
    );
  }

  const cards = challenge.questions.map((q) => (
    <QuestionCard key={q.id} question={q} total={challenge.questions.length} />
  ));

  return (
    <section>
      <p className="text-sm text-fg-muted mb-4">
        CodeAkhada #{dayNumber(date)} · {formatDateLong(date)}
      </p>
      <ChallengeRunner
        questions={challenge.questions}
        cards={cards}
        initialAnswers={submission.answers}
        closesAt={closesAt}
        saveDraft={saveDraftAnswer}
        submit={submitChallenge}
      />
    </section>
  );
}

function EmptyState({ title, body, date }: { title: string; body: string; date: string }) {
  return (
    <section className="max-w-xl mx-auto text-center">
      <p className="text-sm text-fg-muted">{formatDateLong(date)}</p>
      <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      <p className="mt-3 text-fg-muted">{body}</p>
      <div className="mt-6">
        <ButtonLink href={`/leaderboard/${yesterdayUtc()}`} variant="secondary">
          Yesterday&apos;s leaderboard
        </ButtonLink>
      </div>
    </section>
  );
}
