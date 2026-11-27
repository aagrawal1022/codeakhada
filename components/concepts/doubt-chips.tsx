"use client";

import type { ReactNode } from "react";
import { doubtAnchorId } from "@/lib/concepts/schema";
import { cn } from "@/lib/utils/format";
import { ExploreOnView } from "./explore-on-view";
import { useReader } from "./reader-context";

export interface ChipItem {
  slug: string;
  question: string;
  /** True in the doubt's first anchor section, which owns the `#doubt-<slug>` id. */
  canonical: boolean;
  /** Server-rendered <DoubtAnswer>. */
  answer: ReactNode;
}

/**
 * "Doubts people have here" after a section. A chip toggles its answer, which renders
 * below the row so nothing above it moves. Expanding sets the hash for sharing.
 */
export function DoubtChips({ sectionId, items }: { sectionId: string; items: ChipItem[] }) {
  const { open, toggle } = useReader();
  const panelId = (slug: string) => `panel-${sectionId}-${slug}`;

  return (
    <div className="mt-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Doubts people have here</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => {
          const expanded = open.has(item.slug);
          return (
            <li key={item.slug} id={item.canonical ? doubtAnchorId(item.slug) : undefined} className="scroll-mt-24">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId(item.slug)}
                onClick={() => toggle(item.slug)}
                className={cn(
                  "inline-flex max-w-full items-start gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                  expanded
                    ? "border-accent bg-accent/10 text-fg"
                    : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                )}
              >
                <span aria-hidden className="font-mono text-xs text-accent pt-0.5">
                  {expanded ? "−" : "?"}
                </span>
                <span>{item.question}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {items.map((item) =>
        open.has(item.slug) ? (
          <section
            key={item.slug}
            id={panelId(item.slug)}
            role="region"
            aria-label={item.question}
            className="mt-3 rounded-card border border-accent/40 bg-surface p-5 sm:p-6"
          >
            <ExploreOnView slug={item.slug}>
              <h3 className="text-lg font-bold leading-snug">{item.question}</h3>
              {item.answer}
            </ExploreOnView>
          </section>
        ) : null,
      )}
    </div>
  );
}
