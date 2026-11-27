import Link from "next/link";
import type { Doubt } from "@/lib/concepts/schema";
import { doubtAnchorId } from "@/lib/concepts/schema";
import { Mdx } from "./mdx";

/** One doubt with its answer and onward links. Deep-linkable as `#doubt-<slug>`. */
export function DoubtEntry({ doubt, index }: { doubt: Doubt; index: number }) {
  const id = doubtAnchorId(doubt.slug);
  return (
    <article id={id} className="scroll-mt-20 rounded-card border border-border bg-surface p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="font-mono text-xs text-accent pt-1">D{index + 1}</span>
        <h3 className="text-lg font-bold leading-snug">
          <a href={`#${id}`} className="hover:text-accent">
            {doubt.question}
          </a>
        </h3>
      </div>
      <Mdx source={doubt.body} className="mt-4" />
      <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
        <dt className="text-fg-muted">Arises in</dt>
        <dd className="flex flex-wrap gap-2">
          {doubt.anchorSections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-md border border-border px-2 py-0.5 hover:border-accent">
              {s.title}
            </a>
          ))}
        </dd>
        <dt className="text-fg-muted">Keep going</dt>
        <dd className="flex flex-wrap gap-2">
          {doubt.links.map((l) => (
            <Link key={l.href} href={l.href} className="text-accent hover:text-accent-strong">
              {l.kind === "doubt" ? "Doubt: " : "Concept: "}
              {l.label}
            </Link>
          ))}
        </dd>
        {doubt.practice.length > 0 && (
          <>
            <dt className="text-fg-muted">Practice topics</dt>
            <dd className="font-mono text-xs text-fg-muted">{doubt.practice.join(" · ")}</dd>
          </>
        )}
        {doubt.sources.length > 0 && (
          <>
            <dt className="text-fg-muted">Sources</dt>
            <dd className="space-y-1">
              {doubt.sources.map((s) => (
                <a key={s.url} href={s.url} rel="noopener noreferrer" target="_blank" className="block hover:text-accent">
                  {s.title}
                  {s.author ? `, ${s.author}` : ""} ↗
                </a>
              ))}
            </dd>
          </>
        )}
      </dl>
    </article>
  );
}
