import type { Concept } from "./schema";
import { conceptHref, doubtHref } from "./schema";

/** Markdown and MDX syntax stripped enough for a meta description or a JSON-LD answer. */
export function plainText(markdown: string, max = 600): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>[\s\S]*?<\/[^>]+>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[`*_~>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" ")))}…`;
}

/**
 * JSON-LD for a concept page: the article, plus its doubts as an FAQPage so search engines can
 * show a doubt and the start of its answer directly. The site URL comes from metadataBase.
 */
export function conceptJsonLd(concept: Concept, siteUrl: string) {
  const url = new URL(conceptHref(concept.slug), siteUrl).toString();
  const article = {
    "@type": "TechArticle",
    "@id": `${url}#article`,
    headline: concept.title,
    description: concept.summary,
    url,
    dateModified: concept.updatedAt,
    keywords: concept.topics.join(", "),
    author: { "@type": "Organization", name: "CodeAkhada" },
    publisher: { "@type": "Organization", name: "CodeAkhada", url: siteUrl },
    isPartOf: { "@type": "WebSite", name: "CodeAkhada", url: siteUrl },
    citation: concept.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url, ...(s.author ? { author: s.author } : {}) })),
  };
  const faq =
    concept.doubts.length > 0
      ? {
          "@type": "FAQPage",
          "@id": `${url}#doubts`,
          mainEntity: concept.doubts.map((d) => ({
            "@type": "Question",
            name: d.question,
            url: new URL(doubtHref(concept.slug, d.slug), siteUrl).toString(),
            acceptedAnswer: { "@type": "Answer", text: plainText(d.body, 1200) },
          })),
        }
      : null;
  return { "@context": "https://schema.org", "@graph": faq ? [article, faq] : [article] };
}
