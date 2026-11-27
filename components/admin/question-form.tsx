"use client";

import { useActionState, useState } from "react";
import type { QuestionFormState } from "@/actions/admin/questions";
import type { QuestionWithKey } from "@/lib/server/admin-queries";
import type { ConceptOption } from "@/lib/concepts/content";
import type { McqOption, QuestionType } from "@/lib/challenge/types";
import { DEFAULT_POINTS, QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const OPTION_KEYS = ["A", "B", "C", "D", "E"] as const;
const TYPES: QuestionType[] = ["mcq", "code_output", "subjective", "design"];

interface QuestionFormProps {
  question: QuestionWithKey | null;
  concepts: ConceptOption[];
  action: (prev: QuestionFormState, formData: FormData) => Promise<QuestionFormState>;
}

export function QuestionForm({ question, concepts, action }: QuestionFormProps) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [type, setType] = useState<QuestionType>(question?.type ?? "mcq");
  const [concept, setConcept] = useState<string>(question?.concept_slug ?? "");
  const doubts = concepts.find((c) => c.slug === concept)?.doubts ?? [];
  const [points, setPoints] = useState<number>(question?.default_points ?? DEFAULT_POINTS[type]);
  const options = (question?.options as McqOption[] | null) ?? [];
  const optionText = (key: string) => options.find((o) => o.key === key)?.text ?? "";

  const onTypeChange = (next: QuestionType) => {
    setType(next);
    if (!question) setPoints(DEFAULT_POINTS[next]);
  };

  return (
    <form action={formAction} className="space-y-6">
      {question && <input type="hidden" name="id" value={question.id} />}

      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Type">
          <select name="type" value={type} onChange={(e) => onTypeChange(e.target.value as QuestionType)} className={input}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Topic">
          <input name="topic" defaultValue={question?.topic ?? ""} placeholder="JavaScript, SQL, System design…" className={input} required />
        </Field>
        <Field label="Difficulty 1-5">
          <input name="difficulty" type="number" min={1} max={5} defaultValue={question?.difficulty ?? 3} className={input} />
        </Field>
        <Field label="Points">
          <input name="default_points" type="number" min={1} max={100} value={points} onChange={(e) => setPoints(Number(e.target.value))} className={input} />
        </Field>
      </div>

      <Field label="Prompt (markdown-lite: paragraphs, `code`, **bold**, ``` blocks)">
        <textarea name="prompt" rows={5} defaultValue={question?.prompt ?? ""} className={input} required />
      </Field>

      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Field label="Code snippet (optional, shown highlighted under the prompt)">
          <textarea name="code" rows={8} defaultValue={question?.code ?? ""} className={`${input} font-mono text-sm`} spellCheck={false} />
        </Field>
        <Field label="Language">
          <input name="language" defaultValue={question?.language ?? ""} placeholder="js, ts, py, sql…" className={input} />
        </Field>
      </div>

      {type === "mcq" && (
        <fieldset className="space-y-3 rounded-card border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Options</legend>
          {OPTION_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-3">
              <span className="w-6 font-mono text-sm text-fg-muted">{key}</span>
              <input name={`opt_${key}`} defaultValue={optionText(key)} className={input} placeholder={key === "E" ? "Optional" : ""} />
            </div>
          ))}
          <Field label="Correct option">
            <select name="correct_option" defaultValue={question?.key?.correct_option ?? "A"} className={input}>
              {OPTION_KEYS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </Field>
        </fieldset>
      )}

      {type === "code_output" && (
        <fieldset className="space-y-3 rounded-card border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Accepted outputs</legend>
          <p className="text-xs text-fg-muted">Separate alternative outputs with a line containing only ===</p>
          <textarea
            name="accepted_outputs"
            rows={5}
            defaultValue={(question?.key?.accepted_outputs ?? []).join("\n===\n")}
            className={`${input} font-mono text-sm`}
            spellCheck={false}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="case_sensitive" defaultChecked={question?.key?.case_sensitive ?? false} />
            Case sensitive
          </label>
        </fieldset>
      )}

      {(type === "subjective" || type === "design") && (
        <fieldset className="space-y-3 rounded-card border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Grading</legend>
          <Field label="Rubric for the AI grader (what earns points, what loses them)">
            <textarea name="rubric" rows={6} defaultValue={question?.key?.rubric ?? ""} className={input} />
          </Field>
          <Field label="Model answer (shown to players after close)">
            <textarea name="model_answer" rows={6} defaultValue={question?.key?.model_answer ?? ""} className={input} />
          </Field>
        </fieldset>
      )}

      <fieldset className="grid gap-4 rounded-card border border-border p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-semibold">Practises (Learn section)</legend>
        <Field label="Concept">
          <select name="concept_slug" value={concept} onChange={(e) => setConcept(e.target.value)} className={input}>
            <option value="">None</option>
            {concepts.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
                {c.status === "stub" ? " (coming soon)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Doubt (optional)">
          <select name="doubt_slug" defaultValue={question?.doubt_slug ?? ""} className={input} disabled={!concept || doubts.length === 0}>
            <option value="">Whole concept</option>
            {doubts.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.question}
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      <Field label="Explanation (shown with results)">
        <textarea name="explanation" rows={4} defaultValue={question?.key?.explanation ?? ""} className={input} />
      </Field>

      <div className="flex flex-wrap items-center gap-4">
        <Field label="Status">
          <select name="status" defaultValue={question?.status ?? "draft"} className={input}>
            <option value="draft">Draft</option>
            <option value="ready">Ready</option>
            <option value="archived">Archived</option>
          </select>
        </Field>
        <div className="ml-auto flex items-center gap-3">
          {state.error && (
            <p role="alert" className="text-sm text-danger">
              {state.error}
            </p>
          )}
          <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending && <Spinner />}
            {pending ? "Saving…" : question ? "Save changes" : "Create question"}
          </Button>
        </div>
      </div>
    </form>
  );
}

const input =
  "w-full rounded-xl border border-border bg-bg-elevated px-3 py-2 text-sm focus:border-accent outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-fg-muted">{label}</span>
      {children}
    </label>
  );
}
