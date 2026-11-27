import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import rehypeShikiFromHighlighter from "@shikijs/rehype/core";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import type { MDXComponents } from "mdx/types";
import { remarkDiagram } from "@/lib/concepts/remark-diagram";
import { cn } from "@/lib/utils/format";
import { Callout } from "./callout";
import { Diagram } from "./diagram";
import { Figure } from "./figure";
import { CONCEPT_THEME, getConceptHighlighter } from "./highlighter";

interface MdxProps {
  /** MDX body without frontmatter, from `lib/concepts/content.ts`. */
  source: string;
  className?: string;
}

/** Components every concept and doubt body may use without importing. */
const components: MDXComponents = { Callout, Diagram, Figure };

/**
 * Compiles and renders an MDX body on the server. Headings get ids from rehype-slug,
 * which `lib/concepts/sections.ts` mirrors so doubt anchors are validated at build time.
 * Code fences are highlighted by Shiki; ```mermaid fences become <Diagram>.
 */
export function Mdx({ source, className }: MdxProps) {
  return renderMdx(source, className);
}

/**
 * Cached per (source, className). Shiki's tokenizer reads Date.now(), which Cache Components
 * reject in an uncached prerender; inside "use cache" the value is computed once and stored.
 */
async function renderMdx(source: string, className?: string) {
  "use cache";
  const highlighter = await getConceptHighlighter();
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm, remarkDiagram],
    rehypePlugins: [rehypeSlug, [rehypeShikiFromHighlighter, highlighter, { theme: CONCEPT_THEME, fallbackLanguage: "text" }]],
  });
  return (
    <div className={cn("prose-akhada text-[15px] leading-relaxed", className)}>
      <Content components={components} />
    </div>
  );
}
