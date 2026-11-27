import GithubSlugger from "github-slugger";
import type { Section } from "./schema";

export interface SectionChunk extends Section {
  /** MDX of the section without its `##` heading line. */
  body: string;
}

export interface SplitBody {
  /** MDX before the first `##` heading. */
  intro: string;
  sections: SectionChunk[];
}

/**
 * Splits an MDX body at its `##` headings. Ids match what rehype-slug would give the
 * heading: every heading level feeds one slugger in document order, so duplicate titles
 * get the same `-1`, `-2` suffixes here and at render time. Fenced code is skipped.
 */
export function splitSections(body: string): SplitBody {
  const slugger = new GithubSlugger();
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const sections: SectionChunk[] = [];
  const introLines: string[] = [];
  let current: SectionChunk | null = null;
  let fence: string | null = null;

  for (const line of lines) {
    const fenceMatch = /^(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (fenceMatch && fenceMatch[1].startsWith(fence[0]) && fenceMatch[1].length >= fence.length) fence = null;
      push(line);
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[1];
      push(line);
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      const title = plainText(heading[2]);
      const id = slugger.slug(title);
      if (heading[1].length === 2) {
        current = { id, title, body: "" };
        sections.push(current);
        continue;
      }
    }
    push(line);
  }

  function push(line: string) {
    if (current) current.body += (current.body ? "\n" : "") + line;
    else introLines.push(line);
  }

  return { intro: introLines.join("\n").trim(), sections: sections.map((s) => ({ ...s, body: s.body.trim() })) };
}

/** The `##` sections of an MDX body with their ids. */
export function extractSections(body: string): Section[] {
  return splitSections(body).sections.map(({ id, title }) => ({ id, title }));
}

/** Rough reading time: article plus every doubt answer, 220 words a minute, at least one minute. */
export function readingMinutes(...bodies: string[]) {
  const words = bodies.join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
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
