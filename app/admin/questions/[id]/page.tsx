import { notFound } from "next/navigation";
import { saveQuestion } from "@/actions/admin/questions";
import { QuestionForm } from "@/components/admin/question-form";
import { PracticeBacklink } from "@/components/concepts/practice-backlink";
import { conceptOptions } from "@/lib/concepts/content";
import { QuestionCard } from "@/components/challenge/question-card";
import { getQuestionWithKey } from "@/lib/server/admin-queries";
import type { McqOption } from "@/lib/challenge/types";

export default async function EditQuestionPage({ params }: PageProps<"/admin/questions/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const question = await getQuestionWithKey(id);
  if (!question) notFound();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Edit question</h1>
        {question.used_on.length > 0 && (
          <p className="mt-1 text-sm text-accent">
            Used on {question.used_on.join(", ")}. Edits change what players see on those days.
          </p>
        )}
        <div className="mt-6">
          <QuestionForm question={question} concepts={conceptOptions()} action={saveQuestion} />
        </div>
      </div>
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-fg-muted">Player preview</h2>
        <QuestionCard
          total={5}
          question={{
            id: question.id,
            type: question.type,
            position: 1,
            points: question.default_points,
            topic: question.topic,
            difficulty: question.difficulty,
            prompt: question.prompt,
            code: question.code,
            language: question.language,
            options: (question.options as McqOption[] | null) ?? null,
            conceptSlug: question.concept_slug,
            doubtSlug: question.doubt_slug,
          }}
        />
        <PracticeBacklink conceptSlug={question.concept_slug} doubtSlug={question.doubt_slug} className="mt-3 text-sm" />
      </section>
    </div>
  );
}
