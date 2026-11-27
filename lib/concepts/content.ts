import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { cache } from "react";
import {
  ConceptFrontmatterSchema,
  DoubtFrontmatterSchema,
  SLUG_RE,
  conceptHref,
  doubtHref,
  parseRelated,
  type Concept,
  type Doubt,
  type RelatedConcept,
  type RelatedVia,
  type ResolvedLink,
} from "./schema";
import { extractSections, readingMinutes } from "./sections";

/** Repo-relative root of the concept graph. */
export const CONTENT_ROOT = "content/concepts";

export class ConceptGraphError extends Error {
  constructor(public readonly problems: string[]) {
    super(
      `Concept graph is invalid (${problems.length} problem${problems.length === 1 ? "" : "s"}):\n` +
        problems.map((p) => `  - ${p}`).join("\n"),
    );
    this.name = "ConceptGraphError";
  }
}

/** Every concept with its doubts, links resolved. Throws ConceptGraphError if any file or link is wrong. */
export const loadGraph = cache((): Concept[] => {
  const problems: string[] = [];
  const concepts = readConcepts(problems);
  resolveLinks(concepts, problems);
  if (problems.length) throw new ConceptGraphError(problems);
  buildRelated(concepts);
  return concepts.sort((a, b) => a.title.localeCompare(b.title));
});

/** Doubts marked `featured`, most recently updated concept first; falls back to the first doubts of published concepts. */
export function featuredDoubts(limit: number): { concept: Concept; doubt: Doubt }[] {
  const published = loadGraph()
    .filter((c) => c.status === "published")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const all = published.flatMap((concept) => concept.doubts.map((doubt) => ({ concept, doubt })));
  const featured = all.filter((x) => x.doubt.featured);
  return (featured.length >= limit ? featured : [...featured, ...all.filter((x) => !x.doubt.featured)]).slice(0, limit);
}

export function listConcepts(): Concept[] {
  return loadGraph();
}

export function getConcept(slug: string): Concept | null {
  return loadGraph().find((c) => c.slug === slug) ?? null;
}

/** Returns the list of problems instead of throwing; used by `scripts/validate-concepts.ts`. */
export function validateGraph(): string[] {
  try {
    loadGraph();
    return [];
  } catch (err) {
    if (err instanceof ConceptGraphError) return err.problems;
    throw err;
  }
}

function readConcepts(problems: string[]): Concept[] {
  const root = path.join(process.cwd(), CONTENT_ROOT);
  const concepts: Concept[] = [];
  for (const slug of readdirSync(root).filter((d) => statSync(path.join(root, d)).isDirectory()).sort()) {
    if (!SLUG_RE.test(slug)) {
      problems.push(`${CONTENT_ROOT}/${slug}: folder name must be kebab-case`);
      continue;
    }
    const file = `${CONTENT_ROOT}/${slug}/index.mdx`;
    let parsed: matter.GrayMatterFile<string>;
    try {
      parsed = matter(readFileSync(path.join(process.cwd(), file), "utf8"));
    } catch {
      problems.push(`${file}: missing or unreadable`);
      continue;
    }
    const fm = ConceptFrontmatterSchema.safeParse(parsed.data);
    if (!fm.success) {
      problems.push(...fm.error.issues.map((i) => `${file}: frontmatter ${i.path.join(".") || "root"} ${i.message}`));
      continue;
    }
    const sections = extractSections(parsed.content);
    if (sections.length === 0) problems.push(`${file}: no "##" sections; doubts need a section to anchor to`);
    const concept: Concept = {
      ...fm.data,
      slug,
      file,
      body: parsed.content,
      sections,
      doubts: [],
      readingMinutes: readingMinutes(parsed.content),
      inbound: [],
      related: [],
    };
    concept.doubts = readDoubts(concept, problems);
    concepts.push(concept);
  }
  return concepts;
}

function readDoubts(concept: Concept, problems: string[]): Doubt[] {
  const dir = path.join(process.cwd(), CONTENT_ROOT, concept.slug, "doubts");
  let names: string[];
  try {
    names = readdirSync(dir).filter((f) => f.endsWith(".mdx")).sort();
  } catch {
    return [];
  }
  const doubts: Doubt[] = [];
  for (const name of names) {
    const slug = name.slice(0, -".mdx".length);
    const file = `${CONTENT_ROOT}/${concept.slug}/doubts/${name}`;
    if (!SLUG_RE.test(slug)) {
      problems.push(`${file}: file name must be kebab-case`);
      continue;
    }
    const parsed = matter(readFileSync(path.join(dir, name), "utf8"));
    const fm = DoubtFrontmatterSchema.safeParse(parsed.data);
    if (!fm.success) {
      problems.push(...fm.error.issues.map((i) => `${file}: frontmatter ${i.path.join(".") || "root"} ${i.message}`));
      continue;
    }
    if (!parsed.content.trim()) problems.push(`${file}: empty answer`);
    const anchorSections = fm.data.anchors.flatMap((id) => {
      const section = concept.sections.find((s) => s.id === id);
      if (!section) {
        problems.push(
          `${file}: anchor "${id}" is not a section of ${concept.slug} (sections: ${concept.sections.map((s) => s.id).join(", ") || "none"})`,
        );
        return [];
      }
      return [section];
    });
    doubts.push({ ...fm.data, slug, concept: concept.slug, file, body: parsed.content, anchorSections, links: [] });
  }
  return doubts;
}

function resolveLinks(concepts: Concept[], problems: string[]) {
  const bySlug = new Map(concepts.map((c) => [c.slug, c]));
  for (const concept of concepts) {
    for (const doubt of concept.doubts) {
      doubt.links = doubt.related.flatMap((raw): ResolvedLink[] => {
        const ref = parseRelated(raw);
        const target = bySlug.get(ref.concept);
        if (!target) {
          problems.push(`${doubt.file}: related "${raw}" points to unknown concept "${ref.concept}"`);
          return [];
        }
        const backlink: ResolvedLink = { kind: "doubt", href: doubtHref(doubt.concept, doubt.slug), label: doubt.question, concept: doubt.concept };
        if (ref.kind === "concept") {
          target.inbound.push(backlink);
          return [{ kind: "concept", href: conceptHref(target.slug), label: target.title, concept: target.slug }];
        }
        if (ref.concept === doubt.concept && ref.doubt === doubt.slug) {
          problems.push(`${doubt.file}: related "${raw}" links the doubt to itself`);
          return [];
        }
        const targetDoubt = target.doubts.find((d) => d.slug === ref.doubt);
        if (!targetDoubt) {
          problems.push(`${doubt.file}: related "${raw}" points to unknown doubt "${ref.doubt}" in ${target.slug}`);
          return [];
        }
        if (target.slug !== doubt.concept) target.inbound.push(backlink);
        return [{ kind: "doubt", href: doubtHref(target.slug, targetDoubt.slug), label: targetDoubt.question, concept: target.slug }];
      });
    }
  }
}

/**
 * For every concept, the other concepts it shares a doubt with. Outbound: a doubt here links to
 * the other concept or one of its doubts. Inbound: a doubt there links here. Each connection
 * names the doubt so the reader can open it. Order: most connections first, then by title.
 */
function buildRelated(concepts: Concept[]) {
  const bySlug = new Map(concepts.map((c) => [c.slug, c]));
  for (const concept of concepts) {
    const acc = new Map<string, RelatedConcept>();
    const add = (slug: string, via: RelatedVia) => {
      const target = bySlug.get(slug);
      if (!target || slug === concept.slug) return;
      const entry =
        acc.get(slug) ??
        (acc.set(slug, { slug, title: target.title, summary: target.summary, status: target.status, via: [] }).get(slug) as RelatedConcept);
      if (!entry.via.some((v) => v.href === via.href)) entry.via.push(via);
    };
    for (const doubt of concept.doubts) {
      for (const link of doubt.links) {
        add(link.concept, { question: doubt.question, href: doubtHref(concept.slug, doubt.slug), where: "here" });
      }
    }
    for (const link of concept.inbound) {
      add(link.concept, { question: link.label, href: link.href, where: "there" });
    }
    concept.related = [...acc.values()].sort((a, b) => b.via.length - a.via.length || a.title.localeCompare(b.title));
  }
}

/** What a question's concept and doubt slugs point at, or null if either no longer exists. */
export interface PracticeTarget {
  conceptSlug: string;
  conceptTitle: string;
  conceptHref: string;
  /** Present when the question is tied to a specific doubt. */
  doubt: { slug: string; question: string; href: string } | null;
}

export function resolvePractice(conceptSlug: string | null, doubtSlug: string | null): PracticeTarget | null {
  if (!conceptSlug) return null;
  const concept = getConcept(conceptSlug);
  if (!concept) return null;
  const doubt = doubtSlug ? concept.doubts.find((d) => d.slug === doubtSlug) : undefined;
  if (doubtSlug && !doubt) return null;
  return {
    conceptSlug,
    conceptTitle: concept.title,
    conceptHref: conceptHref(conceptSlug),
    doubt: doubt ? { slug: doubt.slug, question: doubt.question, href: doubtHref(conceptSlug, doubt.slug) } : null,
  };
}

/** Options for the admin question form: every concept with its doubts. Serialisable. */
export interface ConceptOption {
  slug: string;
  title: string;
  status: "published" | "stub";
  doubts: { slug: string; question: string }[];
}

export function conceptOptions(): ConceptOption[] {
  return loadGraph().map((c) => ({
    slug: c.slug,
    title: c.title,
    status: c.status,
    doubts: c.doubts.map((d) => ({ slug: d.slug, question: d.question })),
  }));
}
