"use client";

import { useEffect, useId, useState } from "react";

/**
 * Mermaid diagram rendered in the browser. The source is server-rendered as a <pre> so the
 * page is readable before, or without, the mermaid bundle, which loads only when a page has
 * a diagram. Authored in MDX as a ```mermaid fence (see lib/concepts/remark-diagram.ts).
 */
export function Diagram({ code, title }: { code: string; title?: string }) {
  const reactId = useId();
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const id = `diagram-${reactId.replace(/[^a-zA-Z0-9]/g, "")}`;
    import("mermaid")
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          themeVariables: {
            darkMode: true,
            background: "transparent",
            primaryColor: "#151c26",
            primaryBorderColor: "#324357",
            primaryTextColor: "#e9eef4",
            secondaryColor: "#10151d",
            tertiaryColor: "#0b0e13",
            lineColor: "#93a1b3",
            fontFamily: "var(--font-mono), ui-monospace, monospace",
            fontSize: "13px",
          },
        });
        const out = await mermaid.render(id, code);
        if (alive) setSvg(out.svg);
      })
      .catch((err) => console.error("Diagram failed to render", err));
    return () => {
      alive = false;
    };
  }, [code, reactId]);

  return (
    <figure className="diagram mt-4 overflow-x-auto rounded-xl border border-border bg-bg-elevated p-4">
      {svg ? (
        // Mermaid output under securityLevel "strict", from repo-authored source.
        <div className="mx-auto w-fit [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <pre className="!mt-0 !border-0 !bg-transparent !p-0 text-xs text-fg-muted" aria-label="Diagram source">
          {code}
        </pre>
      )}
      {title && <figcaption className="mt-3 text-center text-xs text-fg-muted">{title}</figcaption>}
    </figure>
  );
}
