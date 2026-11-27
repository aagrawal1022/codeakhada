import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Callout } from "@/components/concepts/callout";
import { ConceptArticle } from "@/components/concepts/concept-article";
import { DoubtRail } from "@/components/concepts/doubt-rail";
import { DoubtTrail } from "@/components/concepts/doubt-trail";
import { CoverageLine } from "@/components/concepts/coverage-line";
import { ExploredLoader } from "@/components/concepts/explored-loader";
import { ConceptReader } from "@/components/concepts/reader-context";
import { ConceptPractice } from "@/components/concepts/practice-list";
import { RelatedConcepts } from "@/components/concepts/related-concepts";
import { Sources } from "@/components/concepts/sources";
import { PendingLink } from "@/components/ui/pending-link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getConcept, listConcepts } from "@/lib/concepts/content";
import { conceptHref } from "@/lib/concepts/schema";
import { conceptJsonLd } from "@/lib/concepts/seo";

export function generateStaticParams() {
  return listConcepts().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/concepts/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const concept = getConcept(slug);
  if (!concept) return { title: "Concept not found", robots: { index: false } };
  const path = conceptHref(concept.slug);
  const description =
    concept.status === "stub"
      ? `${concept.summary} Coming soon on CodeAkhada.`
      : `${concept.summary} ${concept.doubts.length} doubts answered in place, with sources.`;
  return {
    title: concept.title,
    description,
    keywords: concept.topics,
    alternates: { canonical: path },
    robots: concept.status === "stub" ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "article",
      title: `${concept.title} · CodeAkhada`,
      description,
      url: path,
      modifiedTime: concept.updatedAt,
      tags: concept.topics,
    },
    twitter: { card: "summary_large_image", title: `${concept.title} · CodeAkhada`, description },
  };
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

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return (
    <ConceptReader conceptSlug={concept.slug}>
      <script
        type="application/ld+json"
        // Built from repo content only; JSON.stringify output with "<" escaped so it cannot close the tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(conceptJsonLd(concept, siteUrl)).replace(/</g, "\\u003c") }}
      />
      {/* Request-time: the learner's saved marks. Inside Suspense so the page itself stays static. */}
      <Suspense fallback={null}>
        <ExploredLoader conceptSlug={concept.slug} />
      </Suspense>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-12">
        <div className="max-w-[65ch] pb-16 lg:pb-0">
          <DoubtTrail conceptSlug={concept.slug} conceptTitle={concept.title} />
          <header className="mt-4">
            <p className="font-mono text-xs text-fg-muted">
              {concept.topics.join(" · ")} · difficulty {concept.difficulty}/5 · {concept.readingMinutes} min read
            </p>
            <h1 className="mt-2 text-4xl font-extrabold leading-tight">{concept.title}</h1>
            <p className="mt-3 text-lg text-fg-muted">{concept.summary}</p>
            {concept.status === "published" && <CoverageLine total={concept.doubts.length} conceptSlug={concept.slug} />}
          </header>
          {concept.status === "stub" && (
            <Callout kind="note" title="Coming soon">
              <p>
                This page exists because doubts elsewhere lead here. The article and its doubt set are being written; the
                related concepts below take you back to where you came from.
              </p>
            </Callout>
          )}
          <ConceptArticle concept={concept} />
          {concept.status === "published" && (
            <Suspense fallback={null}>
              <ConceptPractice conceptSlug={concept.slug} />
            </Suspense>
          )}
          <RelatedConcepts related={concept.related} />
          <Sources sources={concept.sources} className="mt-14 border-t border-border pt-6" />
          <p className="mt-6 text-xs text-fg-faint">Updated {concept.updatedAt}</p>
        </div>
        <DoubtRail sections={concept.sections} doubts={concept.doubts.map((d) => ({ slug: d.slug, question: d.question }))} />
      </div>
    </ConceptReader>
  );
}
