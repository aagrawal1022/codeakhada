import GithubSlugger from "github-slugger";
import matter from "gray-matter";
import { DoubtFrontmatterSchema, RELATED_RE, SLUG_RE } from "./schema";

export interface DoubtFileInput {
  question: string;
  /** Section ids the doubt arises in; the first is where its deep link lands. */
  anchors: string[];
  /** `concept:<slug>` or `doubt:<concept>/<slug>` entries, already validated against the graph. */
  related: string[];
  practice?: string[];
  /** Markdown body: two to six paragraphs answering the doubt. */
  body: string;
}

/** A file name from the question: first six meaningful words, kebab-case. */
export function suggestDoubtSlug(question: string): string {
  const stop = new Set(["a", "an", "the", "is", "are", "do", "does", "did", "i", "my", "to", "of", "in", "on", "and", "or", "it", "be", "can", "we", "you", "how", "what", "why", "when", "should", "also", "there"]);
  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !stop.has(w))
    .slice(0, 6);
  const slug = new GithubSlugger().slug(words.join(" ")) || "new-doubt";
  return SLUG_RE.test(slug) ? slug : slug.replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "") || "new-doubt";
}

function yamlString(s: string) {
  return JSON.stringify(s);
}

/** The text of `content/concepts/<concept>/doubts/<slug>.mdx` for a doubt. */
export function doubtFileText(input: DoubtFileInput): string {
  const related = input.related.filter((r) => RELATED_RE.test(r));
  const lines = [
    "---",
    `question: ${yamlString(input.question.trim())}`,
    `anchors: [${input.anchors.join(", ")}]`,
    "related:",
    ...related.map((r) => `  - ${r}`),
    `practice: [${(input.practice ?? []).join(", ")}]`,
    "sources: []",
    "---",
    "",
    input.body.trim(),
    "",
  ];
  return lines.join("\n");
}

/** Parses generated file text the way the loader will; returns problems, empty when valid. */
export function validateDoubtFileText(text: string): string[] {
  const parsed = matter(text);
  const fm = DoubtFrontmatterSchema.safeParse(parsed.data);
  const problems = fm.success ? [] : fm.error.issues.map((i) => `${i.path.join(".") || "frontmatter"}: ${i.message}`);
  if (!parsed.content.trim()) problems.push("body: empty answer");
  return problems;
}
