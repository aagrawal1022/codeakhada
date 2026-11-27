import type { Metadata } from "next";
import { ConceptIndex, type IndexConcept } from "@/components/concepts/concept-index";
import { listConcepts } from "@/lib/concepts/content";
import { getPracticeDayCounts } from "@/lib/server/practice";

export const metadata: Metadata = {
  title: "Concepts",
  description: "Interview concepts explained as the doubts people actually have while reading, answered in place and linked onward.",
  alternates: { canonical: "/concepts" },
  openGraph: {
    type: "website",
    title: "Concepts, doubt by doubt · CodeAkhada",
    description: "Interview concepts explained as the doubts people actually have while reading, answered in place and linked onward.",
    url: "/concepts",
  },
  twitter: { card: "summary_large_image" },
};

export default async function ConceptsPage() {
  const days = await getPracticeDayCounts();
  const concepts: IndexConcept[] = listConcepts().map((c) => ({
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    topics: c.topics,
    difficulty: c.difficulty,
    readingMinutes: c.readingMinutes,
    status: c.status,
    days: days[c.slug] ?? 0,
    doubts: c.doubts.map((d) => ({ slug: d.slug, question: d.question })),
  }));
  return (
    <div className="max-w-3xl mx-auto">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Learn</p>
      <h1 className="mt-3 text-4xl font-extrabold">Concepts, doubt by doubt</h1>
      <p className="mt-4 text-lg text-fg-muted">
        Each concept is a short article with the doubts readers raise at every section, each answered in place and
        linked onward. Read it once and leave with no unexplored doubt.
      </p>
      <ConceptIndex concepts={concepts} />
    </div>
  );
}
