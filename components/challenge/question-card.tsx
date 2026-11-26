import type { ReactNode } from "react";
import type { PlayerQuestion } from "@/lib/challenge/types";
import { QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { CodeBlock } from "@/components/ui/code-block";
import { Prose } from "@/components/ui/prose";

/**
 * Server-rendered question body: header, prompt, highlighted code.
 * The interactive answer input is passed in as children by the client runner.
 */
export function QuestionCard({
  question,
  total,
  children,
}: {
  question: PlayerQuestion;
  total: number;
  children?: ReactNode;
}) {
  return (
    <article className="rounded-card border border-border bg-surface p-5 sm:p-7">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
        <span className="font-mono">
          Q{question.position}/{total}
        </span>
        <span className="h-1 w-1 rounded-full bg-border-strong" />
        <span>{QUESTION_TYPE_LABEL[question.type]}</span>
        <span className="h-1 w-1 rounded-full bg-border-strong" />
        <span>{question.topic}</span>
        <span className="ml-auto font-semibold text-accent">{question.points} pts</span>
      </header>
      <div className="mt-4">
        <Prose text={question.prompt} />
      </div>
      {question.code && (
        <div className="mt-4">
          <CodeBlock code={question.code} language={question.language} />
        </div>
      )}
      {children && <div className="mt-6">{children}</div>}
    </article>
  );
}
