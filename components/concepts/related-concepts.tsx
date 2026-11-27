import type { RelatedConcept } from "@/lib/concepts/schema";
import { conceptHref } from "@/lib/concepts/schema";
import { PendingLink } from "@/components/ui/pending-link";

/** Other concepts connected to this one through doubts, built from the graph rather than hand-written. */
export function RelatedConcepts({ related }: { related: RelatedConcept[] }) {
  if (related.length === 0) return null;
  return (
    <section className="mt-14" aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-2xl font-bold">
        Related concepts
      </h2>
      <p className="mt-1 text-sm text-fg-muted">Connected by the doubts below. Open a doubt to see why.</p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {related.map((r) => (
          <li key={r.slug} className="rounded-card border border-border bg-surface p-5">
            <div className="flex items-baseline justify-between gap-3">
              <PendingLink href={conceptHref(r.slug)} className="text-lg font-bold hover:text-accent">
                {r.title}
              </PendingLink>
              {r.status === "stub" && <span className="shrink-0 font-mono text-[11px] text-fg-faint">coming soon</span>}
            </div>
            <p className="mt-1 text-sm text-fg-muted">{r.summary}</p>
            <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
              {r.via.map((v) => (
                <li key={v.href} className="flex gap-2">
                  <span aria-hidden className="font-mono text-xs text-accent pt-0.5">
                    ?
                  </span>
                  <PendingLink href={v.href} className="text-fg-muted hover:text-fg">
                    {v.question}
                    <span className="ml-1 text-xs text-fg-faint">{v.where === "here" ? "on this page" : `in ${r.title}`}</span>
                  </PendingLink>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
