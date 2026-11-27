import { createHighlighter, type BundledLanguage, type Highlighter } from "shiki";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

/** Languages concept articles may fence. Add here when a new one is needed. */
export const CONCEPT_LANGS: BundledLanguage[] = [
  "javascript",
  "typescript",
  "tsx",
  "python",
  "sql",
  "go",
  "java",
  "rust",
  "bash",
  "json",
  "yaml",
  "http",
];

export const CONCEPT_THEME = "github-dark-default";

let instance: Promise<Highlighter> | null = null;

/**
 * One highlighter per server process. The JavaScript regex engine is used instead of the
 * default oniguruma WASM engine because the latter times itself with Date.now(), which
 * Cache Components reject during prerendering.
 */
export function getConceptHighlighter() {
  instance ??= createHighlighter({
    themes: [CONCEPT_THEME],
    langs: CONCEPT_LANGS,
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return instance;
}
