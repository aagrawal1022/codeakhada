import { Suspense } from "react";
import type { Concept, Doubt } from "@/lib/concepts/schema";
import { Mdx } from "./mdx";
import { DoubtPractice } from "./practice-list";
import { Sources } from "./sources";
import { TrailLink } from "./trail-link";

/** The answer to one doubt plus where it arises, where to go next, practice topics and sources. */
export function DoubtAnswer({ doubt, concept, sectionId }: { doubt: Doubt; concept: Concept; sectionId: string }) {
  const otherSections = doubt.anchorSections.filter((s) => s.id !== sectionId);
  const from = { conceptSlug: concept.slug, conceptTitle: concept.title, doubtSlug: doubt.slug, question: doubt.question };

  return (
    <>
      <Mdx source={doubt.body} className="mt-3" />
      <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
        <dt className="text-fg-muted">Keep going</dt>
        <dd className="flex flex-wrap gap-x-4 gap-y-1">
          {doubt.links.map((l) => (
            <TrailLink key={l.href} href={l.href} from={from} className="text-accent hover:text-accent-strong">
              <span className="text-fg-faint">{l.kind === "doubt" ? "Doubt · " : "Concept · "}</span>
              {l.label}
            </TrailLink>
          ))}
        </dd>
        {otherSections.length > 0 && (
          <>
            <dt className="text-fg-muted">Also arises in</dt>
            <dd className="flex flex-wrap gap-2">
              {otherSections.map((s) => (
                <a key={s.id} href={`#${s.id}`} className="rounded-md border border-border px-2 py-0.5 hover:border-accent">
                  {s.title}
                </a>
              ))}
            </dd>
          </>
        )}
        <Suspense fallback={null}>
          <DoubtPractice conceptSlug={concept.slug} doubtSlug={doubt.slug} />
        </Suspense>
        {doubt.practice.length > 0 && (
          <>
            <dt className="text-fg-muted">Practice topics</dt>
            <dd className="font-mono text-xs text-fg-muted">{doubt.practice.join(" · ")}</dd>
          </>
        )}
      </dl>
      <Sources sources={doubt.sources} className="mt-4 [&>h2]:text-xs [&>h2]:text-fg-muted [&>ul]:text-xs" />
    </>
  );
}
