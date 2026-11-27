import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Callout } from "@/components/concepts/callout";
import { ConceptArticle } from "@/components/concepts/concept-article";
import { DoubtRail } from "@/components/concepts/doubt-rail";
import { DoubtTrail } from "@/components/concepts/doubt-trail";
import { ConceptReader } from "@/components/concepts/reader-context";
import { Sources } from "@/components/concepts/sources";
import { PendingLink } from "@/components/ui/pending-link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getConcept, listConcepts } from "@/lib/concepts/content";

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
    <div>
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
    <ConceptReader>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-12">
        <div className="max-w-[65ch] pb-16 lg:pb-0">
          <DoubtTrail conceptSlug={concept.slug} conceptTitle={concept.title} />
          <header className="mt-4">
            <p className="font-mono text-xs text-fg-muted">
              {concept.topics.join(" · ")} · difficulty {concept.difficulty}/5 · {concept.readingMinutes} min read
            </p>
            <h1 className="mt-2 text-4xl font-extrabold leading-tight">{concept.title}</h1>
            <p className="mt-3 text-lg text-fg-muted">{concept.summary}</p>
            {concept.status === "published" && (
              <p className="mt-3 text-sm text-fg-muted">
                {concept.doubts.length} doubt{concept.doubts.length === 1 ? "" : "s"} answered along the way. Open one when
                it is yours; follow its links when it is not the last.
              </p>
            )}
          </header>
          {concept.status === "stub" && (
            <Callout kind="note" title="Coming soon">
              <p>
                This page exists because doubts elsewhere lead here. The article and its doubt set are being written; the
                links below take you back to where you came from.
              </p>
            </Callout>
          )}
          <ConceptArticle concept={concept} />
          {concept.inbound.length > 0 && (
            <section className="mt-12 rounded-card border border-border bg-bg-elevated p-5 text-sm" aria-labelledby="inbound-heading">
              <h2 id="inbound-heading" className="font-semibold">
                Doubts that lead here
              </h2>
              <ul className="mt-2 space-y-1.5">
                {concept.inbound.map((l) => (
                  <li key={l.href}>
                    <PendingLink href={l.href} className="text-fg-muted hover:text-fg">
                      {l.label}
                    </PendingLink>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Sources sources={concept.sources} className="mt-14 border-t border-border pt-6" />
          <p className="mt-6 text-xs text-fg-faint">Updated {concept.updatedAt}</p>
        </div>
        <DoubtRail sections={concept.sections} doubts={concept.doubts.map((d) => ({ slug: d.slug, question: d.question }))} />
      </div>
    </ConceptReader>
  );
}
