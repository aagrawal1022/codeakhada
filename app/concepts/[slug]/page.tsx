import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DoubtEntry } from "@/components/concepts/doubt-entry";
import { Mdx } from "@/components/concepts/mdx";
import { PendingLink } from "@/components/ui/pending-link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getConcept, listConcepts } from "@/lib/concepts/content";
import { doubtAnchorId } from "@/lib/concepts/schema";

export function generateStaticParams() {
  return listConcepts().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/concepts/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const concept = getConcept(slug);
  if (!concept) return { title: "Concept not found" };
  return { title: concept.title, description: concept.summary };
}

export default function ConceptPage({ params }: PageProps<"/concepts/[slug]">) {
  return (
    <div className="max-w-3xl mx-auto">
      <PendingLink href="/concepts" className="text-sm text-fg-muted hover:text-fg">
        ← All concepts
      </PendingLink>
      {/* The slug is URL data, so it is read inside Suspense to keep the app shell shared across concepts. */}
      <Suspense fallback={<PageSkeleton />}>
        <ConceptBody params={params} />
      </Suspense>
    </div>
  );
}

async function ConceptBody({ params }: { params: PageProps<"/concepts/[slug]">["params"] }) {
  const { slug } = await params;
  const concept = getConcept(slug);
  if (!concept) notFound();

  return (
    <>
      <header className="mt-4">
        <p className="font-mono text-xs text-fg-muted">
          {concept.topics.join(" · ")} · difficulty {concept.difficulty}/5 · updated {concept.updatedAt}
        </p>
        <h1 className="mt-2 text-4xl font-extrabold">{concept.title}</h1>
        <p className="mt-3 text-lg text-fg-muted">{concept.summary}</p>
      </header>

      <nav aria-label="Doubts in this concept" className="mt-8 rounded-card border border-border bg-bg-elevated p-5 text-sm">
        <p className="font-semibold">
          Doubts people have here <span className="font-normal text-fg-muted">({concept.doubts.length})</span>
        </p>
        <ol className="mt-3 space-y-1.5">
          {concept.doubts.map((d, i) => (
            <li key={d.slug} className="flex gap-3">
              <span className="font-mono text-xs text-accent pt-0.5">D{i + 1}</span>
              <a href={`#${doubtAnchorId(d.slug)}`} className="hover:text-accent">
                {d.question}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Mdx source={concept.body} className="mt-10 text-base" />

      <section aria-labelledby="doubts-heading" className="mt-14 space-y-5">
        <h2 id="doubts-heading" className="text-2xl font-bold">
          Doubts, answered
        </h2>
        {concept.doubts.map((d, i) => (
          <DoubtEntry key={d.slug} doubt={d} index={i} />
        ))}
      </section>

      <footer className="mt-14 border-t border-border pt-6 text-sm text-fg-muted">
        <h2 className="font-semibold text-fg">Sources</h2>
        <ul className="mt-2 space-y-1.5">
          {concept.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} rel="noopener noreferrer" target="_blank" className="hover:text-fg">
                {s.title}
                {s.author ? `, ${s.author}` : ""} ↗
              </a>
              {s.note && <span className="block text-xs">{s.note}</span>}
            </li>
          ))}
        </ul>
      </footer>
    </>
  );
}
