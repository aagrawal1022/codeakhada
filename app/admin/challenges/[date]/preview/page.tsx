import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionCard } from "@/components/challenge/question-card";
import { Prose } from "@/components/ui/prose";
import { formatDateLong, isValidDateParam } from "@/lib/challenge/date";
import type { McqOption } from "@/lib/challenge/types";
import { getComposerData } from "@/lib/server/admin-queries";

/** The day as a player sees it, with the answer key underneath each question. */
export default async function PreviewDayPage({ params }: PageProps<"/admin/challenges/[date]/preview">) {
  const { date } = await params;
  if (!isValidDateParam(date)) notFound();
  const data = await getComposerData(date);

  return (
    <div className="max-w-3xl">
      <Link href={`/admin/challenges/${date}`} className="text-sm text-fg-muted hover:text-fg">
        ← Back to composer
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Preview · {formatDateLong(date)}</h1>
      <div className="mt-6 space-y-6">
        {data.selected.map((q, i) => (
          <div key={q.id}>
            <QuestionCard
              total={data.selected.length}
              question={{
                id: q.id,
                type: q.type,
                position: i + 1,
                points: q.default_points,
                topic: q.topic,
                difficulty: q.difficulty,
                prompt: q.prompt,
                code: q.code,
                language: q.language,
                options: (q.options as McqOption[] | null) ?? null,
                conceptSlug: q.concept_slug,
                doubtSlug: q.doubt_slug,
              }}
            />
            <div className="mx-4 rounded-b-card border border-t-0 border-accent/30 bg-accent/5 px-4 py-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">Answer key (admin only)</p>
              {q.key?.correct_option && <p className="mt-1">Correct: {q.key.correct_option}</p>}
              {q.key?.accepted_outputs && (
                <pre className="mt-1 whitespace-pre-wrap font-mono text-xs">{q.key.accepted_outputs.join("\n===\n")}</pre>
              )}
              {q.key?.rubric && (
                <div className="mt-2">
                  <p className="text-xs text-fg-muted">Rubric</p>
                  <Prose text={q.key.rubric} className="text-sm" />
                </div>
              )}
              {q.key?.explanation && (
                <div className="mt-2">
                  <p className="text-xs text-fg-muted">Explanation</p>
                  <Prose text={q.key.explanation} className="text-sm" />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
