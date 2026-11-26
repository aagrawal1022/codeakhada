import { Fragment, type ReactNode } from "react";

/**
 * Minimal, safe markdown-lite for prompts and explanations:
 * blank-line paragraphs, `inline code`, **bold**, and ``` fenced blocks.
 * Renders to React elements, so no HTML injection is possible.
 */
export function Prose({ text, className }: { text: string; className?: string }) {
  const blocks = splitBlocks(text);
  return (
    <div className={`prose-akhada text-[15px] leading-relaxed ${className ?? ""}`}>
      {blocks.map((block, i) =>
        block.kind === "code" ? (
          <pre key={i}>
            <code>{block.text}</code>
          </pre>
        ) : (
          <p key={i}>{renderInline(block.text)}</p>
        ),
      )}
    </div>
  );
}

type Block = { kind: "p" | "code"; text: string };

function splitBlocks(text: string): Block[] {
  const out: Block[] = [];
  const parts = text.replace(/\r\n?/g, "\n").split(/```[a-zA-Z0-9_-]*\n?/);
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      out.push({ kind: "code", text: part.replace(/\n$/, "") });
      return;
    }
    for (const para of part.split(/\n{2,}/)) {
      const trimmed = para.trim();
      if (trimmed) out.push({ kind: "p", text: trimmed });
    }
  });
  return out;
}

function renderInline(text: string): ReactNode {
  // Split on `code` and **bold** tokens, keeping delimiters.
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`")) return <code key={i}>{tok.slice(1, -1)}</code>;
    if (tok.startsWith("**") && tok.endsWith("**")) return <strong key={i}>{tok.slice(2, -2)}</strong>;
    return <Fragment key={i}>{withLineBreaks(tok)}</Fragment>;
  });
}

function withLineBreaks(text: string): ReactNode {
  const lines = text.split("\n");
  return lines.map((line, i) => (
    <Fragment key={i}>
      {line}
      {i < lines.length - 1 && <br />}
    </Fragment>
  ));
}
