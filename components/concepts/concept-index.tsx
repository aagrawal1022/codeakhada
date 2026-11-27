"use client";

import { useMemo, useState } from "react";
import { conceptHref, doubtHref } from "@/lib/concepts/schema";
import { PendingLink } from "@/components/ui/pending-link";
import { cn } from "@/lib/utils/format";

export interface IndexConcept {
  slug: string;
  title: string;
  summary: string;
  topics: string[];
  difficulty: number;
  readingMinutes: number;
  status: "published" | "stub";
  /** Closed challenge days with a question tied to this concept. */
  days: number;
  doubts: { slug: string; question: string }[];
}

/** The /concepts list with a topic filter and a text search over titles, summaries and doubt questions, all client-side. */
export function ConceptIndex({ concepts }: { concepts: IndexConcept[] }) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<string | null>(null);
  const topics = useMemo(() => [...new Set(concepts.flatMap((c) => c.topics))].sort(), [concepts]);

  const q = query.trim().toLowerCase();
  const matches = concepts
    .filter((c) => !topic || c.topics.includes(topic))
    .map((c) => {
      const hitDoubts = q ? c.doubts.filter((d) => d.question.toLowerCase().includes(q)) : [];
      const hit = !q || c.title.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q) || hitDoubts.length > 0;
      return { concept: c, hit, hitDoubts };
    })
    .filter((m) => m.hit);
  const published = matches.filter((m) => m.concept.status === "published");
  const stubs = matches.filter((m) => m.concept.status === "stub");

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex-1">
          <span className="sr-only">Search concepts and doubts</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a concept or a doubt, e.g. NoSQL"
            className="h-11 w-full rounded-xl border border-border bg-bg-elevated px-4 text-sm outline-none focus:border-accent"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
          <TopicChip active={topic === null} onClick={() => setTopic(null)}>
            All
          </TopicChip>
          {topics.map((t) => (
            <TopicChip key={t} active={topic === t} onClick={() => setTopic(topic === t ? null : t)}>
              {t}
            </TopicChip>
          ))}
        </div>
      </div>

      <p className="mt-4 text-xs text-fg-muted" role="status">
        {published.length} concept{published.length === 1 ? "" : "s"}
        {stubs.length > 0 && `, ${stubs.length} coming soon`}
        {q && ` matching “${query.trim()}”`}
      </p>

      <ul className="mt-4 grid gap-4">
        {published.map(({ concept: c, hitDoubts }) => (
          <li key={c.slug} className="rounded-card border border-border bg-surface p-5 transition-colors hover:border-accent">
            <PendingLink href={conceptHref(c.slug)} className="block">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-bold">{c.title}</h2>
                <span className="shrink-0 font-mono text-xs text-fg-muted">
                  {c.doubts.length} doubt{c.doubts.length === 1 ? "" : "s"}
                </span>
              </div>
              <p className="mt-2 text-sm text-fg-muted">{c.summary}</p>
              <p className="mt-3 font-mono text-xs text-fg-muted">
                {c.topics.join(" · ")} · difficulty {c.difficulty}/5 · {c.readingMinutes} min read
                {c.days > 0 && ` · appeared on ${c.days} day${c.days === 1 ? "" : "s"}`}
              </p>
            </PendingLink>
            {hitDoubts.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
                {hitDoubts.map((d) => (
                  <li key={d.slug} className="flex gap-2">
                    <span aria-hidden className="font-mono text-xs text-accent pt-0.5">
                      ?
                    </span>
                    <PendingLink href={doubtHref(c.slug, d.slug)} className="text-fg-muted hover:text-fg">
                      {d.question}
                    </PendingLink>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {published.length === 0 && (
          <li className="rounded-card border border-dashed border-border p-6 text-center text-sm text-fg-muted">
            Nothing matches yet. Try another word, or ask for it once asking a doubt ships.
          </li>
        )}
      </ul>

      {stubs.length > 0 && (
        <section className="mt-12">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted">Coming soon</h2>
          <p className="mt-1 text-sm text-fg-muted">Doubts on the pages above already point here. Each gets its own page and doubt set.</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {stubs.map(({ concept: c }) => (
              <li key={c.slug}>
                <PendingLink
                  href={conceptHref(c.slug)}
                  className="inline-flex rounded-xl border border-border px-3 py-1.5 text-sm text-fg-muted hover:border-accent hover:text-fg"
                >
                  {c.title}
                </PendingLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function TopicChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 rounded-xl border px-3 font-mono text-xs transition-colors",
        active ? "border-accent bg-accent/10 text-fg" : "border-border text-fg-muted hover:border-border-strong hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}
