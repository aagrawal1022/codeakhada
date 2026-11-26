import { codeToHtml, type BundledLanguage } from "shiki";

const KNOWN: Record<string, BundledLanguage> = {
  js: "javascript",
  javascript: "javascript",
  jsx: "jsx",
  ts: "typescript",
  typescript: "typescript",
  tsx: "tsx",
  py: "python",
  python: "python",
  sql: "sql",
  go: "go",
  java: "java",
  rust: "rust",
  rs: "rust",
  c: "c",
  cpp: "cpp",
  cs: "csharp",
  csharp: "csharp",
  kotlin: "kotlin",
  swift: "swift",
  ruby: "ruby",
  php: "php",
  bash: "bash",
  sh: "bash",
  shell: "bash",
  json: "json",
  yaml: "yaml",
  html: "html",
  css: "css",
};

/** Server-rendered, Shiki-highlighted code. No highlighter ships to the browser. */
export async function CodeBlock({ code, language }: { code: string; language: string | null }) {
  const lang = (language && KNOWN[language.toLowerCase()]) || "text";
  const html = await codeToHtml(code, {
    lang,
    theme: "github-dark-default",
  });
  return (
    <div
      className="code-block rounded-xl border border-border overflow-x-auto text-[13px] leading-6 [&>pre]:p-4 [&>pre]:!bg-bg-elevated"
      // Shiki escapes the source, so this HTML is safe to inject.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
