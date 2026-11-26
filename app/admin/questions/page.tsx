import Link from "next/link";
import { archiveQuestion } from "@/actions/admin/questions";
import { buttonClasses } from "@/components/ui/button";
import { PendingLink } from "@/components/ui/pending-link";
import { SubmitButton } from "@/components/ui/submit-button";
import { QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { listQuestions, type QuestionStatus, type QuestionType } from "@/lib/server/admin-queries";
import { cn } from "@/lib/utils/format";

const TYPES: QuestionType[] = ["mcq", "code_output", "subjective", "design"];
const STATUSES: QuestionStatus[] = ["draft", "ready", "archived"];

export default async function QuestionsPage({ searchParams }: PageProps<"/admin/questions">) {
  const params = await searchParams;
  const type = TYPES.find((t) => t === params.type);
  const status = STATUSES.find((s) => s === params.status);
  const questions = await listQuestions({ type, status });

  const filterLink = (next: { type?: QuestionType; status?: QuestionStatus }) => {
    const sp = new URLSearchParams();
    const t = "type" in next ? next.type : type;
    const s = "status" in next ? next.status : status;
    if (t) sp.set("type", t);
    if (s) sp.set("status", s);
    const qs = sp.toString();
    return `/admin/questions${qs ? `?${qs}` : ""}`;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Question bank</h1>
        <PendingLink href="/admin/questions/new" className={buttonClasses("primary", "sm")}>
          New question
        </PendingLink>
      </div>
      {typeof params.saved === "string" && (
        <p className="mt-3 text-sm text-success">Saved.</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <Link href={filterLink({ type: undefined })} className={chip(!type)}>
          All types
        </Link>
        {TYPES.map((t) => (
          <Link key={t} href={filterLink({ type: t })} className={chip(type === t)}>
            {QUESTION_TYPE_LABEL[t]}
          </Link>
        ))}
        <span className="w-px bg-border mx-1" />
        <Link href={filterLink({ status: undefined })} className={chip(!status)}>
          Active
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={filterLink({ status: s })} className={chip(status === s)}>
            {s}
          </Link>
        ))}
      </div>

      <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-surface">
        {questions.length === 0 && <li className="px-5 py-8 text-center text-sm text-fg-muted">No questions match.</li>}
        {questions.map((q) => (
          <li key={q.id} className="flex items-start gap-4 px-5 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <Link href={`/admin/questions/${q.id}`} className="block truncate font-medium hover:text-accent">
                {q.prompt.replace(/\s+/g, " ").slice(0, 110)}
              </Link>
              <p className="mt-0.5 text-xs text-fg-muted">
                {QUESTION_TYPE_LABEL[q.type]} · {q.topic} · difficulty {q.difficulty} · {q.default_points} pts
                {q.used_on.length > 0 && <span className="ml-2 text-fg-faint">used {q.used_on.join(", ")}</span>}
                {!q.key?.explanation && <span className="ml-2 text-danger">no explanation</span>}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold",
                q.status === "ready" && "bg-success/15 text-success",
                q.status === "draft" && "bg-accent/15 text-accent",
                q.status === "archived" && "bg-surface-hover text-fg-faint",
              )}
            >
              {q.status}
            </span>
            {q.status !== "archived" && q.used_on.length === 0 && (
              <form action={archiveQuestion}>
                <input type="hidden" name="id" value={q.id} />
                <SubmitButton plain className="inline-flex items-center gap-1 text-xs text-fg-faint hover:text-danger" pendingLabel="Archiving">
                  Archive
                </SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function chip(active: boolean) {
  return cn(
    "rounded-full border px-3 py-1 transition-colors",
    active ? "border-accent text-accent" : "border-border text-fg-muted hover:border-border-strong",
  );
}
