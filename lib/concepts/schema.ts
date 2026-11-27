import { z } from "zod";

/** `kebab-case` identifiers used for concept slugs, doubt slugs and section ids. */
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slug = z.string().regex(SLUG_RE, "must be kebab-case: lowercase letters, digits and single hyphens");

/** YAML parses an unquoted 2026-11-27 as a Date; accept both and keep the YYYY-MM-DD string. */
const isoDate = z.union([
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD"),
  z.date().transform((d) => d.toISOString().slice(0, 10)),
]);

export const SourceSchema = z.object({
  title: z.string().min(1),
  url: z.url(),
  author: z.string().min(1).optional(),
  note: z.string().min(1).optional(),
});

export const ConceptFrontmatterSchema = z
  .object({
    title: z.string().min(1),
    summary: z.string().min(1),
    topics: z.array(slug).min(1),
    difficulty: z.number().int().min(1).max(5),
    updatedAt: isoDate,
    sources: z.array(SourceSchema).default([]),
    /** A stub exists so links to it are never dead; it is listed as "coming soon" and has no doubts yet. */
    status: z.enum(["published", "stub"]).default("published"),
  })
  .refine((c) => c.status === "stub" || c.sources.length > 0, {
    message: "a published concept needs at least one source",
    path: ["sources"],
  });

/** `concept:<slug>` or `doubt:<concept-slug>/<doubt-slug>`. */
export const RELATED_RE = /^(?:concept:([a-z0-9-]+)|doubt:([a-z0-9-]+)\/([a-z0-9-]+))$/;

export const DoubtFrontmatterSchema = z.object({
  question: z.string().min(1),
  anchors: z.array(slug).min(1),
  related: z.array(z.string().regex(RELATED_RE, "must be concept:<slug> or doubt:<concept>/<slug>")).min(1),
  practice: z.array(slug).default([]),
  sources: z.array(SourceSchema).default([]),
  /** Shown on the home page until explored counts (#36) can rank doubts by use. */
  featured: z.boolean().default(false),
});

export type Source = z.infer<typeof SourceSchema>;
export type ConceptFrontmatter = z.infer<typeof ConceptFrontmatterSchema>;
export type DoubtFrontmatter = z.infer<typeof DoubtFrontmatterSchema>;

export interface Section {
  id: string;
  title: string;
}

export type RelatedRef = { kind: "concept"; concept: string } | { kind: "doubt"; concept: string; doubt: string };

export function parseRelated(raw: string): RelatedRef {
  const m = RELATED_RE.exec(raw);
  if (!m) throw new Error(`Invalid related link "${raw}"`);
  return m[1] ? { kind: "concept", concept: m[1] } : { kind: "doubt", concept: m[2], doubt: m[3] };
}

/** A related link after validation: where it points and what to call it. */
export interface ResolvedLink {
  kind: "concept" | "doubt";
  href: string;
  label: string;
  /** Concept the link lands on; lets the UI say "in Sharding" when it leaves the page. */
  concept: string;
}

export interface Doubt extends DoubtFrontmatter {
  slug: string;
  /** Concept slug this doubt belongs to. */
  concept: string;
  /** `/content/concepts/<concept>/doubts/<slug>.mdx`, repo-relative, for error messages. */
  file: string;
  /** Answer body, MDX without frontmatter. */
  body: string;
  anchorSections: Section[];
  links: ResolvedLink[];
}

export interface Concept extends ConceptFrontmatter {
  slug: string;
  file: string;
  /** Article body, MDX without frontmatter. */
  body: string;
  sections: Section[];
  doubts: Doubt[];
  /** Article only, minutes at 220 wpm. */
  readingMinutes: number;
  /** Doubts elsewhere that link to this concept or to one of its doubts. */
  inbound: ResolvedLink[];
  /** Other concepts this one is connected to through doubts, both directions, built from the graph. */
  related: RelatedConcept[];
}

/** A doubt that connects two concepts: either on this page ("here") or on the other one ("there"). */
export interface RelatedVia {
  question: string;
  href: string;
  where: "here" | "there";
}

export interface RelatedConcept {
  slug: string;
  title: string;
  summary: string;
  status: "published" | "stub";
  via: RelatedVia[];
}

export function conceptHref(slug: string) {
  return `/concepts/${slug}`;
}

export function doubtHref(concept: string, doubt: string) {
  return `/concepts/${concept}#doubt-${doubt}`;
}

export function doubtAnchorId(doubt: string) {
  return `doubt-${doubt}`;
}
