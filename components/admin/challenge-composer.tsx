"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { QuestionWithKey } from "@/lib/server/admin-queries";
import type { ActionResult } from "@/actions/challenge";
import { QUESTIONS_PER_DAY, QUESTION_TYPE_LABEL } from "@/lib/challenge/types";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/format";

interface ComposerProps {
  date: string;
  status: "none" | "draft" | "published";
  title: string | null;
  selected: QuestionWithKey[];
  pool: QuestionWithKey[];
  locked: boolean;
  actions: {
    compose: (input: { date: string; questionIds: string[] }) => Promise<ActionResult>;
    autoCompose: (input: { date: string }) => Promise<ActionResult<{ picked: number }>>;
    publish: (input: { date: string; title?: string }) => Promise<ActionResult>;
    unpublish: (input: { date: string }) => Promise<ActionResult>;
  };
}

export function ChallengeComposer({ date, status, title: initialTitle, selected: initialSelected, pool, locked, actions }: ComposerProps) {
  const router = useRouter();
  const [selected, setSelected] = useState(initialSelected);
  const [title, setTitle] = useState(initialTitle ?? "");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"save" | "auto" | "publish" | "unpublish" | null>(null);

  const selectedIds = new Set(selected.map((q) => q.id));
  const available = pool.filter((q) => !selectedIds.has(q.id));
  const dirty = initialSelected.map((q) => q.id).join() !== selected.map((q) => q.id).join();

  const run = (key: NonNullable<typeof busy>, fn: () => Promise<ActionResult<unknown>>, okText: string) =>
    start(async () => {
      setMessage(null);
      setBusy(key);
      const res = await fn();
      setBusy(null);
      if (res.ok) {
        setMessage({ kind: "ok", text: okText });
        router.refresh();
      } else {
        setMessage({ kind: "error", text: res.error });
      }
    });

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= selected.length) return;
    const next = [...selected];
    [next[i], next[j]] = [next[j], next[i]];
    setSelected(next);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">
            Today&apos;s set <span className="text-fg-muted font-normal">({selected.length}/{QUESTIONS_PER_DAY})</span>
          </h2>
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-xs font-semibold",
              status === "published" ? "bg-success/15 text-success" : "bg-accent/15 text-accent",
            )}
          >
            {status === "none" ? "not started" : status}
          </span>
        </div>

        <ol className="divide-y divide-border rounded-card border border-border bg-surface">
          {selected.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-fg-muted">Pick questions from the pool or auto-compose.</li>
          )}
          {selected.map((q, i) => (
            <li key={q.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <span className="font-mono text-fg-muted">Q{i + 1}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/questions/${q.id}`} className="block truncate hover:text-accent">
                  {q.prompt.replace(/\s+/g, " ").slice(0, 90)}
                </Link>
                <p className="text-xs text-fg-muted">
                  {QUESTION_TYPE_LABEL[q.type]} · {q.topic} · {q.default_points} pts
                </p>
              </div>
              {!locked && (
                <div className="flex shrink-0 items-center gap-1 text-xs">
                  <button type="button" onClick={() => move(i, -1)} className="px-1 text-fg-muted hover:text-fg" aria-label="Move up">
                    ↑
                  </button>
                  <button type="button" onClick={() => move(i, 1)} className="px-1 text-fg-muted hover:text-fg" aria-label="Move down">
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(selected.filter((s) => s.id !== q.id))}
                    className="px-1 text-fg-muted hover:text-danger"
                    aria-label="Remove"
                  >
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>

        {!locked && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pending || !dirty}
              onClick={() => run("save", () => actions.compose({ date, questionIds: selected.map((q) => q.id) }), "Saved.")}
            >
              {busy === "save" && <Spinner className="h-3.5 w-3.5" />}
              {busy === "save" ? "Saving…" : "Save set"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() => run("auto", () => actions.autoCompose({ date }), "Auto-composed from the pool.")}
            >
              {busy === "auto" && <Spinner className="h-3.5 w-3.5" />}
              {busy === "auto" ? "Composing…" : "Auto-compose"}
            </Button>
            {status !== "published" ? (
              <>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Optional title"
                  className="h-9 rounded-xl border border-border bg-bg-elevated px-3 text-sm"
                />
                <Button
                  size="sm"
                  disabled={pending || dirty || selected.length !== QUESTIONS_PER_DAY}
                  onClick={() => run("publish", () => actions.publish({ date, title: title || undefined }), "Published.")}
                >
                  {busy === "publish" && <Spinner className="h-3.5 w-3.5" />}
                  {busy === "publish" ? "Publishing…" : "Publish"}
                </Button>
              </>
            ) : (
              <Button variant="danger" size="sm" disabled={pending} onClick={() => run("unpublish", () => actions.unpublish({ date }), "Back to draft.")}>
                {busy === "unpublish" && <Spinner className="h-3.5 w-3.5" />}
                {busy === "unpublish" ? "Unpublishing…" : "Unpublish"}
              </Button>
            )}
          </div>
        )}
        {dirty && !locked && <p className="text-xs text-accent">Unsaved changes. Save the set before publishing.</p>}
        {message && (
          <p role="status" className={cn("text-sm", message.kind === "ok" ? "text-success" : "text-danger")}>
            {message.text}
          </p>
        )}
      </section>

      <section>
        <h2 className="font-semibold">
          Pool <span className="text-fg-muted font-normal">(ready, never used)</span>
        </h2>
        <ul className="mt-4 max-h-[70vh] divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface">
          {available.length === 0 && <li className="px-4 py-6 text-center text-sm text-fg-muted">Pool is empty.</li>}
          {available.map((q) => (
            <li key={q.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate">{q.prompt.replace(/\s+/g, " ").slice(0, 90)}</p>
                <p className="text-xs text-fg-muted">
                  {QUESTION_TYPE_LABEL[q.type]} · {q.topic} · d{q.difficulty} · {q.default_points} pts
                </p>
              </div>
              {!locked && (
                <button
                  type="button"
                  disabled={selected.length >= 10}
                  onClick={() => setSelected([...selected, q])}
                  className="shrink-0 text-xs font-semibold text-accent hover:text-accent-strong disabled:opacity-40"
                >
                  Add
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
