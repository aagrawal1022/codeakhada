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
  return concepts.sort((a, b) => a.title.localeCompare(b.title));
});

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
