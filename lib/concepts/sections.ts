import GithubSlugger from "github-slugger";
import type { Section } from "./schema";

/**
 * Lists the `##` sections of an MDX body with the ids rehype-slug will give them.
 * Every heading level feeds the slugger in document order so duplicate titles get
 * the same `-1`, `-2` suffixes at build time and at render time.
 */
export function extractSections(body: string): Section[] {
  const slugger = new GithubSlugger();
  const sections: Section[] = [];
  for (const line of stripFences(body).split("\n")) {
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const title = plainText(m[2]);
    const id = slugger.slug(title);
    if (m[1].length === 2) sections.push({ id, title });
  }
  return sections;
}

function stripFences(body: string) {
  return body.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "");
}

/** Approximates hast `toString` for inline markdown: links, emphasis, code and HTML tags lose their syntax. */
function plainText(text: string) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[`*_~]/g, "")
    .trim();
}
