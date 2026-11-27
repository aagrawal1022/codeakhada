import type { Root } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import { visit } from "unist-util-visit";

/**
 * Turns ```mermaid fences into <Diagram code="..." /> before rehype runs, so Shiki never
 * sees them and the client component can render the SVG with the source as fallback.
 * An optional title follows the language: ```mermaid Request path
 */
export function remarkDiagram() {
  return (tree: Root) => {
    visit(tree, "code", (node, index, parent) => {
      if (node.lang !== "mermaid" || !parent || index === undefined) return;
      const element: MdxJsxFlowElement = {
        type: "mdxJsxFlowElement",
        name: "Diagram",
        attributes: [
          { type: "mdxJsxAttribute", name: "code", value: node.value },
          ...(node.meta ? [{ type: "mdxJsxAttribute" as const, name: "title", value: node.meta }] : []),
        ],
        children: [],
      };
      parent.children[index] = element;
    });
  };
}
