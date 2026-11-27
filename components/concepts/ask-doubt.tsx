"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { submitDoubt } from "@/actions/doubts";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/format";
import { useReader } from "./reader-context";

interface AskDoubtProps {
  conceptSlug: string;
  sectionId: string;
  sectionTitle: string;
  /** The concept's curated doubts, to point at before someone asks what is already answered. */
  existing: { slug: string; question: string }[];
}

const STOP = new Set(["a", "an", "the", "is", "are", "do", "does", "i", "my", "to", "of", "in", "on", "and", "or", "it", "be", "can", "we", "you", "how", "what", "why", "when", "this", "that", "for", "with", "sharding", "shard"]);

function tokens(text: string) {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
}

/** "Ask a doubt" under a section: a small form, similar-doubt hints, and the learner's own asks here. */
export function AskDoubt({ conceptSlug, sectionId, sectionTitle, existing }: AskDoubtProps) {
  const { signedIn, mine, addMine, show } = useReader();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ownHere = mine.filter((d) => d.sectionId === sectionId);

  const similar = useMemo(() => {
    const t = tokens(text);
    if (t.size < 2) return [];
    return existing
      .map((d) => ({ d, score: [...tokens(d.question)].filter((w) => t.has(w)).length }))
      .filter((x) => x.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.d);
  }, [text, existing]);

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await submitDoubt({ concept: conceptSlug, section: sectionId, question: text });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      addMine(res.data);
      setText("");
      setOpen(false);
    });

  return (
    <div className="mt-5 text-sm">
      {ownHere.length > 0 && (
        <ul className="mb-3 space-y-2">
          {ownHere.map((d) => (
            <li key={d.id} className="rounded-xl border border-border bg-bg-elevated px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <p>
                  <span className="text-fg-muted">You asked: </span>
                  {d.question}
                </p>
                <span
                  className={cn(
                    "shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px]",
                    d.status === "submitted" && "bg-surface text-fg-muted",
                    (d.status === "answered" || d.status === "merged") && "bg-success/15 text-success",
                    d.status === "dismissed" && "bg-surface text-fg-faint",
                  )}
                >
                  {d.status === "submitted" ? "waiting" : d.status}
                </span>
              </div>
              {d.answer && (
                <div className="mt-2 space-y-2 border-t border-border pt-2 text-fg-muted">
                  {d.answer.split(/\n{2,}/).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="text-fg-muted hover:text-fg">
          <span className="text-accent">+</span> Ask a doubt about “{sectionTitle}”
        </button>
      ) : signedIn === false ? (
        <p className="text-fg-muted">
          <Link href={`/login?next=${encodeURIComponent(`/concepts/${conceptSlug}#${sectionId}`)}`} className="text-accent hover:text-accent-strong">
            Sign in
          </Link>{" "}
          to ask a doubt. A guest account is enough.
        </p>
      ) : (
        <div className="rounded-card border border-border bg-surface p-4">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Your doubt about “{sectionTitle}”</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="What is still unclear after reading this section?"
              className="mt-2 w-full rounded-xl border border-border bg-bg-elevated px-3 py-2 text-sm outline-none focus:border-accent"
            />
          </label>
          {similar.length > 0 && (
            <div className="mt-3 rounded-xl border border-accent/40 bg-accent/5 px-3 py-2 text-xs">
              <p className="font-semibold text-accent">Already answered on this page?</p>
              <ul className="mt-1 space-y-1">
                {similar.map((d) => (
                  <li key={d.slug}>
                    <a href={`#doubt-${d.slug}`} onClick={() => show(d.slug)} className="text-fg-muted hover:text-fg">
                      {d.question}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-danger">
              {error}
            </p>
          )}
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-fg-faint">{text.trim().length}/500</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </Button>
              <Button size="sm" onClick={submit} disabled={pending || text.trim().length < 10} aria-busy={pending || undefined}>
                {pending && <Spinner className="h-3.5 w-3.5" />}
                {pending ? "Sending…" : "Ask"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
