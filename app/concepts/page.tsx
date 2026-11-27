import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/pending-link";
import { listConcepts } from "@/lib/concepts/content";
import { conceptHref } from "@/lib/concepts/schema";

export const metadata: Metadata = {
  title: "Concepts",
  description: "Interview concepts explained as the doubts people actually have while reading.",
};

export default function ConceptsPage() {
  const all = listConcepts();
  const concepts = all.filter((c) => c.status === "published");
  const stubs = all.filter((c) => c.status === "stub");
  return (
    <div className="max-w-3xl mx-auto">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Learn</p>
      <h1 className="mt-3 text-4xl font-extrabold">Concepts, doubt by doubt</h1>
      <p className="mt-4 text-lg text-fg-muted">
        Each concept is a short article with the doubts readers raise at every section, each answered in place and
        linked onward. Read it once and leave with no unexplored doubt.
      </p>
      <ul className="mt-10 grid gap-4">
        {concepts.map((c) => (
          <li key={c.slug}>
            <PendingLink
              href={conceptHref(c.slug)}
              className="block rounded-card border border-border bg-surface p-5 transition-colors hover:border-accent"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-bold">{c.title}</h2>
                <span className="shrink-0 font-mono text-xs text-fg-muted">
                  {c.doubts.length} doubt{c.doubts.length === 1 ? "" : "s"}
                </span>
              </div>
              <p className="mt-2 text-sm text-fg-muted">{c.summary}</p>
              <p className="mt-3 font-mono text-xs text-fg-muted">
                {c.topics.join(" · ")} · difficulty {c.difficulty}/5
              </p>
            </PendingLink>
          </li>
        ))}
      </ul>
      {stubs.length > 0 && (
        <section className="mt-12">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted">Coming soon</h2>
          <p className="mt-1 text-sm text-fg-muted">Doubts on the pages above already point here. Each gets its own page and doubt set.</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {stubs.map((c) => (
              <li key={c.slug}>
                <PendingLink href={conceptHref(c.slug)} className="inline-flex rounded-xl border border-border px-3 py-1.5 text-sm text-fg-muted hover:border-accent hover:text-fg">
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
