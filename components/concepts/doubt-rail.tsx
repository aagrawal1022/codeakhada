"use client";

import { useState } from "react";
import type { Section } from "@/lib/concepts/schema";
import { doubtAnchorId } from "@/lib/concepts/schema";
import { cn } from "@/lib/utils/format";
import { useReader } from "./reader-context";

interface RailProps {
  sections: Section[];
  doubts: { slug: string; question: string }[];
}

/**
 * Every section and every doubt of the concept, with explored marks. A sticky aside on
 * desktop; on small screens a bottom bar that opens the same list as a sheet.
 */
export function DoubtRail({ sections, doubts }: RailProps) {
  const { explored } = useReader();
  const [sheet, setSheet] = useState(false);
  const count = doubts.filter((d) => explored.has(d.slug)).length;
  const summary = `${count} of ${doubts.length} explored`;

  return (
    <>
      <aside className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1">
          <RailBody sections={sections} doubts={doubts} summary={summary} />
        </div>
      </aside>

      {doubts.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg/90 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setSheet(true)}
            aria-haspopup="dialog"
            aria-expanded={sheet}
            className="flex h-12 w-full items-center justify-between px-4 text-sm"
          >
            <span className="font-semibold">Doubts</span>
            <span className="text-fg-muted">{summary} ↑</span>
          </button>
        </div>
      )}

      {sheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Doubts in this concept"
          className="fixed inset-0 z-30 lg:hidden"
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setSheet(false)}
            className="absolute inset-0 bg-black/60"
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl border-t border-border bg-bg-elevated p-5 pb-8">
            <div
              className="mx-auto mb-4 h-1 w-10 rounded-full bg-border-strong"
              aria-hidden
            />
            <RailBody
              sections={sections}
              doubts={doubts}
              summary={summary}
              onPick={() => setSheet(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}

function RailBody({
  sections,
  doubts,
  summary,
  onPick,
}: RailProps & { summary: string; onPick?: () => void }) {
  const { explored, show, setExplored, signedIn } = useReader();
  return (
    <div className="space-y-6 text-sm">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
          On this page
        </p>
        <ol className="mt-2 space-y-1.5">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                onClick={onPick}
                className="text-fg-muted hover:text-fg"
              >
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </div>
      {doubts.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            Doubts{" "}
            <span className="normal-case tracking-normal text-fg-faint">
              · {summary}
            </span>
          </p>
          <ol className="mt-2 space-y-2">
            {doubts.map((d) => {
              const done = explored.has(d.slug);
              return (
                <li key={d.slug} className="flex items-start gap-2">
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={done ? `Mark "${d.question}" as not explored` : `Mark "${d.question}" as explored`}
                    title={done ? "Explored. Click to unmark." : "Mark as explored"}
                    onClick={() => setExplored(d.slug, !done)}
                    className={cn(
                      "mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[10px] leading-none transition-colors",
                      done ? "border-accent bg-accent text-accent-ink" : "border-border-strong text-transparent hover:border-accent",
                    )}
                  >
                    ✓
                  </button>
                  <a
                    href={`#${doubtAnchorId(d.slug)}`}
                    onClick={() => {
                      show(d.slug);
                      onPick?.();
                    }}
                    className={cn("text-fg-muted hover:text-fg", done && "text-fg")}
                  >
                    {d.question}
                  </a>
                </li>
              );
            })}
          </ol>
          {signedIn === false && (
            <p className="mt-3 text-xs text-fg-faint">Marks are kept for this visit only. Sign in to keep them across devices.</p>
          )}
        </div>
      )}
    </div>
  );
}
