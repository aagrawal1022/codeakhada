"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/actions/challenge";
import type { MergeFile } from "@/actions/doubts";
import type { DoubtDraft } from "@/lib/server/doubt-drafter";
import type { DoubtQueueItem } from "@/lib/server/doubt-queries";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/format";

interface Props {
  item: DoubtQueueItem;
  actions: {
    draftDoubt: (input: { id: string }) => Promise<ActionResult<DoubtDraft>>;
    answerDoubt: (input: { id: string; answer: string }) => Promise<ActionResult>;
    setDoubtStatus: (input: { id: string; status: "submitted" | "merged" | "dismissed" }) => Promise<ActionResult>;
    mergeDoubtFile: (input: { id: string; question: string; related: string[]; body: string }) => Promise<ActionResult<MergeFile>>;
  };
}

type Busy = "draft" | "answer" | "status" | "merge" | null;

/** One learner doubt in the admin queue: draft, edit, answer, dismiss, or turn into a content file. */
export function DoubtReview({ item, actions }: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(item.status === "submitted");
  const [answer, setAnswer] = useState(item.answer ?? "");
  const [question, setQuestion] = useState(item.question);
  const [related, setRelated] = useState<string[]>([]);
  const [file, setFile] = useState<MergeFile | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [, start] = useTransition();

  const run = <T,>(key: Busy, fn: () => Promise<ActionResult<T>>, then?: (data: T) => void) =>
    start(async () => {
      setMessage(null);
      setBusy(key);
      const res = await fn();
      setBusy(null);
      if (res.ok) then?.(res.data);
      else setMessage({ kind: "error", text: res.error });
    });

  return (
    <article className="rounded-card border border-border bg-surface">
      <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="flex w-full items-start gap-3 px-5 py-4 text-left">
        <span
          className={cn(
            "mt-0.5 shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px]",
            item.status === "submitted" && "bg-accent/15 text-accent",
            item.status === "answered" && "bg-success/15 text-success",
            item.status === "merged" && "bg-info/15 text-info",
            item.status === "dismissed" && "bg-bg-elevated text-fg-faint",
          )}
        >
          {item.status}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{item.question}</span>
          <span className="mt-1 block text-xs text-fg-muted">
            {item.conceptTitle} → {item.sectionTitle} · {item.handle ? `@${item.handle}` : "deleted account"} ·{" "}
            {new Date(item.created_at).toISOString().slice(0, 16).replace("T", " ")} UTC
          </span>
        </span>
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-border px-5 py-4 text-sm">
          <label className="block">
            <span className="text-xs font-medium text-fg-muted">Answer (Markdown paragraphs; the asker sees this once you press Answer)</span>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={8}
              className="mt-1.5 w-full rounded-xl border border-border bg-bg-elevated px-3 py-2 text-sm outline-none focus:border-accent"
              placeholder="Draft with Claude or write it yourself."
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={busy !== null}
              onClick={() =>
                run("draft", () => actions.draftDoubt({ id: item.id }), (d) => {
                  setAnswer(d.answer);
                  setRelated(d.related);
                  if (d.suggestedQuestion) setQuestion(d.suggestedQuestion);
                  setMessage({ kind: "ok", text: `Draft ready. ${d.related.length} related link${d.related.length === 1 ? "" : "s"} suggested.` });
                })
              }
            >
              {busy === "draft" && <Spinner className="h-3.5 w-3.5" />}
              {busy === "draft" ? "Drafting…" : "Draft with Claude"}
            </Button>
            <Button
              size="sm"
              disabled={busy !== null || answer.trim().length < 10}
              onClick={() =>
                run("answer", () => actions.answerDoubt({ id: item.id, answer }), () => {
                  setMessage({ kind: "ok", text: "Answered. The asker sees it on their next visit." });
                  router.refresh();
                })
              }
            >
              {busy === "answer" && <Spinner className="h-3.5 w-3.5" />}
              {busy === "answer" ? "Saving…" : "Answer"}
            </Button>
            {item.status !== "dismissed" ? (
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => run("status", () => actions.setDoubtStatus({ id: item.id, status: "dismissed" }), () => router.refresh())}>
                Dismiss
              </Button>
            ) : (
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => run("status", () => actions.setDoubtStatus({ id: item.id, status: "submitted" }), () => router.refresh())}>
                Reopen
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              className="ml-auto"
              disabled={busy !== null || answer.trim().length < 10}
              onClick={() => run("merge", () => actions.mergeDoubtFile({ id: item.id, question, related, body: answer }), setFile)}
            >
              {busy === "merge" && <Spinner className="h-3.5 w-3.5" />}
              Merge into content
            </Button>
          </div>

          {file && (
            <div className="space-y-2 rounded-xl border border-border bg-bg-elevated p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex-1 text-xs text-fg-muted">
                  Question as it will appear
                  <input value={question} onChange={(e) => setQuestion(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface px-2 py-1 text-sm text-fg" />
                </label>
              </div>
              <p className="font-mono text-xs text-fg-muted">{file.path}</p>
              {file.problems.length > 0 && (
                <ul className="text-xs text-danger">
                  {file.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              <textarea readOnly value={file.text} rows={14} className="w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs" />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(file.text).then(() => setMessage({ kind: "ok", text: "Copied. Create the file, run npm run concepts:check, open a pull request." }))}
                >
                  Copy file
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => run("merge", () => actions.mergeDoubtFile({ id: item.id, question, related, body: answer }), setFile)}
                  disabled={busy !== null}
                >
                  Regenerate
                </Button>
                {item.status !== "merged" && (
                  <Button size="sm" disabled={busy !== null} onClick={() => run("status", () => actions.setDoubtStatus({ id: item.id, status: "merged" }), () => router.refresh())}>
                    Mark merged
                  </Button>
                )}
              </div>
            </div>
          )}

          {message && (
            <p role="status" className={cn("text-xs", message.kind === "ok" ? "text-success" : "text-danger")}>
              {message.text}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
