import type { Concept } from "@/lib/concepts/schema";
import { splitSections } from "@/lib/concepts/sections";
import { AskDoubt } from "./ask-doubt";
import { DoubtAnswer } from "./doubt-answer";
import { DoubtChips, type ChipItem } from "./doubt-chips";
import { Mdx } from "./mdx";

/** The article, section by section, each followed by the doubts anchored to it. */
export function ConceptArticle({ concept }: { concept: Concept }) {
  const { intro, sections } = splitSections(concept.body);
  const existing = concept.doubts.map((d) => ({ slug: d.slug, question: d.question }));
  return (
    <div>
      {intro && <Mdx source={intro} className="mt-8 text-base" />}
      {sections.map((section) => {
        const items: ChipItem[] = concept.doubts
          .filter((d) => d.anchors.includes(section.id))
          .map((d) => ({
            slug: d.slug,
            question: d.question,
            canonical: d.anchors[0] === section.id,
            answer: <DoubtAnswer doubt={d} concept={concept} sectionId={section.id} />,
          }));
        return (
          <section key={section.id} className="mt-12">
            <h2 id={section.id} className="scroll-mt-20 font-display text-2xl font-bold leading-tight">
              <a href={`#${section.id}`} className="hover:text-accent">
                {section.title}
              </a>
            </h2>
            <Mdx source={section.body} className="mt-3 text-base" />
            {items.length > 0 && <DoubtChips sectionId={section.id} items={items} />}
            {concept.status === "published" && (
              <AskDoubt conceptSlug={concept.slug} sectionId={section.id} sectionTitle={section.title} existing={existing} />
            )}
          </section>
        );
      })}
    </div>
  );
}
