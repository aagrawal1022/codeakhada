import { PendingLink } from "@/components/ui/pending-link";
import { formatDateLong } from "@/lib/challenge/date";
import { QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { getPracticeForConcept, type PracticeQuestion } from "@/lib/server/practice";

/** Closed-day questions that practised this concept. Streams in; the article around it is static. */
export async function ConceptPractice({ conceptSlug }: { conceptSlug: string }) {
  const questions = await getPracticeForConcept(conceptSlug);
  if (questions.length === 0) return null;
  const days = new Set(questions.map((q) => q.date)).size;
  return (
    <section className="mt-14" aria-labelledby="practice-heading">
      <h2 id="practice-heading" className="text-2xl font-bold">
        Practice
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        {questions.length} question{questions.length === 1 ? "" : "s"} from {days} closed day{days === 1 ? "" : "s"} tested
        this concept. Open a day to see how it went.
      </p>
      <PracticeRows questions={questions} />
    </section>
  );
}

/** The subset of a concept's practice questions tied to one doubt, rendered inside the doubt's answer. */
export async function DoubtPractice({ conceptSlug, doubtSlug }: { conceptSlug: string; doubtSlug: string }) {
  const questions = (await getPracticeForConcept(conceptSlug)).filter((q) => q.doubtSlug === doubtSlug);
  if (questions.length === 0) return null;
  return (
    <>
      <dt className="text-fg-muted">Practised on</dt>
      <dd>
        <PracticeRows questions={questions} compact />
      </dd>
    </>
  );
}

function PracticeRows({ questions, compact = false }: { questions: PracticeQuestion[]; compact?: boolean }) {
  return (
    <ul className={compact ? "space-y-1.5" : "mt-5 divide-y divide-border rounded-card border border-border bg-surface"}>
      {questions.map((q) => (
        <li key={`${q.date}-${q.questionId}`} className={compact ? "text-sm" : "flex items-start gap-3 px-4 py-3 text-sm"}>
          <PendingLink href={`/leaderboard/${q.date}`} className="group block min-w-0 flex-1">
            <span className="font-mono text-xs text-fg-muted">
              {formatDateLong(q.date)} · Q{q.position} · {QUESTION_TYPE_LABEL[q.type]}
            </span>
            {!compact && <span className="mt-0.5 block truncate text-fg group-hover:text-accent">{q.prompt.replace(/\s+/g, " ")}</span>}
          </PendingLink>
        </li>
      ))}
    </ul>
  );
}
