# 10 · Concepts: the doubt graph

How the Learn section is stored, validated and rendered. Product framing is in [PLAN.md](../PLAN.md) (decision "Learn section" and milestone M5) and in epic [#27](https://github.com/aagrawal1022/codeakhada/issues/27). This doc covers what exists after [#28](https://github.com/aagrawal1022/codeakhada/issues/28): the content model, build-time validation and the two routes. The reading components (doubt chips per section, side rail, trail), learner-submitted doubts and explored marks are later issues and are listed at the end.

## 1. Model

```mermaid
flowchart LR
  C[Concept<br/>content/concepts/slug/index.mdx] -->|"## headings"| S[Section<br/>id from rehype-slug]
  S -->|anchors| D[Doubt<br/>content/concepts/slug/doubts/x.mdx]
  D -->|related| C
  D -->|related| D
  D -.->|practice topics| Q[(questions, later)]
```

| Node | Where | Identity | Required frontmatter |
|---|---|---|---|
| Concept | `content/concepts/<slug>/index.mdx` | folder name, kebab-case | `title`, `summary`, `topics[]`, `difficulty` 1-5, `updatedAt` YYYY-MM-DD, `sources[]` (title, url, optional author and note) |
| Section | each `##` heading in the concept body | the id rehype-slug gives the heading (`## Choosing a shard key` → `choosing-a-shard-key`) | none, derived |
| Doubt | `content/concepts/<slug>/doubts/<doubt-slug>.mdx` | file name, kebab-case | `question`, `anchors[]` (section ids, at least one), `related[]` (at least one), optional `practice[]` (topic slugs) and `sources[]` |

`related` entries are typed strings: `concept:<slug>` or `doubt:<concept-slug>/<doubt-slug>`. A doubt may link to doubts of another concept; that is how the graph crosses concept boundaries. Schemas live in `lib/concepts/schema.ts` (zod).

Concept and doubt bodies are MDX without imports. They are reviewed in pull requests like code, which is the point of keeping them in the repo. This is the one deliberate exception to "no content in the repo": that rule protects question answers, which stay in the database.

## 2. Loading and validation (`lib/concepts/content.ts`)

`loadGraph()` reads every folder under `content/concepts`, parses frontmatter with gray-matter, validates it with zod, extracts sections (`lib/concepts/sections.ts`, which mirrors rehype-slug by feeding every heading to github-slugger in document order), reads the doubts, then resolves every `related` entry to a `{ kind, href, label, concept }` link. It collects problems rather than stopping at the first and throws `ConceptGraphError` listing all of them. It is wrapped in React `cache`, so one request or one build worker reads the files once.

Problems that fail the graph:

- a folder or file name that is not kebab-case; a missing or unparsable `index.mdx`;
- frontmatter that fails its schema (reported as `file: frontmatter field message`);
- a concept with no `##` sections; a doubt with an empty body;
- an anchor that names no section of its concept (the message lists the real section ids);
- a related link to an unknown concept or doubt, or a doubt linking to itself.

Three things run it:

| When | How | Effect of a problem |
|---|---|---|
| `npm run build` | `prebuild` → `scripts/validate-concepts.ts` | build stops before Next starts, problems printed one per line |
| `next build` page generation | `generateStaticParams` and the pages call `listConcepts()` / `getConcept()` | would fail the build too; prebuild just gets there first with a cleaner message |
| `next dev` | same calls on each request | error overlay with the full list, so content mistakes are seen while writing |

`npm run concepts:check` runs the script alone.

## 3. Routes

| Route | Render | Data |
|---|---|---|
| `/concepts` | fully static | `listConcepts()`: title, summary, topics, difficulty, doubt count per concept |
| `/concepts/[slug]` | fully static, `generateStaticParams` lists every concept; unknown slug → `notFound()` | `getConcept(slug)`: header, a numbered list of the doubts as in-page links, the article body, each doubt as an `<article id="doubt-<slug>">`, sources |

Deep links: `/concepts/sharding#doubt-sharding-in-nosql` lands on that doubt; `#choosing-a-shard-key` lands on that section. Both ids are the ones validation checked, so a link produced from frontmatter cannot 404 or scroll nowhere.

Neither page reads cookies, params outside `generateStaticParams` values, or the clock, so under Cache Components they prerender completely. There is no Suspense boundary because there is nothing to stream.

## 4. Rendering (`components/concepts/`)

`Mdx` compiles a body with `@mdx-js/mdx` `evaluate` on the server (remark-gfm for tables and task lists, rehype-slug for heading ids) and renders it inside `.prose-akhada`, the same prose styles used for question prompts, extended in `globals.css` with headings, lists, links, blockquotes and tables. No MDX compiler ships to the browser. `DoubtEntry` renders one doubt: question, answer, "Arises in" (section links), "Keep going" (resolved related links), practice topics and sources.

Code blocks render unhighlighted for now; Shiki highlighting inside MDX comes with the reading components in #29.

## 5. Adding content

1. New concept: create `content/concepts/<slug>/index.mdx` with the frontmatter above and at least one `##` section. Keep heading text plain (no inline code or links) so the derived id is predictable.
2. New doubt: create `content/concepts/<slug>/doubts/<doubt-slug>.mdx`. Anchor it to the section ids where the doubt arises and link it onward to at least one concept or doubt. Two to six paragraphs that resolve that one doubt.
3. Run `npm run concepts:check`. Fix every line it prints.
4. Credit sources in frontmatter. Link, never copy.

## 6. Not yet built (tracked)

- #29 reading components: doubt chips after each section, inline expansion, side rail with explored marks, doubt trail across concepts, Shiki in MDX.
- #30 the full sharding article and its eleven doubts.
- #31 practice links to daily-challenge questions (`questions.concept_slug`).
- #32 Learn in the header, related-concept navigation; #33 SEO and Open Graph.
- #35 ask a doubt (`doubt_submissions`, admin queue, AI-drafted answers); #36 explored marks (`doubt_progress`) and profile coverage.
