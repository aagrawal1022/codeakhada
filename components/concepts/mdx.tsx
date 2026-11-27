import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import type { MDXComponents } from "mdx/types";
import { cn } from "@/lib/utils/format";

interface MdxProps {
  /** MDX body without frontmatter, from `lib/concepts/content.ts`. */
  source: string;
  className?: string;
  components?: MDXComponents;
}

/**
 * Compiles and renders an MDX body on the server. Headings get ids from rehype-slug,
 * which `lib/concepts/sections.ts` mirrors so doubt anchors are validated at build time.
 */
export async function Mdx({ source, className, components }: MdxProps) {
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [rehypeSlug],
  });
  return (
    <div className={cn("prose-akhada text-[15px] leading-relaxed", className)}>
      <Content components={components} />
    </div>
  );
}
