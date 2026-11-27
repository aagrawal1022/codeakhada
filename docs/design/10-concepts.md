# 10 · Concepts: the doubt graph

How the Learn section is stored, validated and rendered. Product framing is in [PLAN.md](../PLAN.md) (decision "Learn section" and milestone M5) and in epic [#27](https://github.com/aagrawal1022/codeakhada/issues/27). This doc covers the content model and build-time validation ([#28](https://github.com/aagrawal1022/codeakhada/issues/28)) and the reading experience ([#29](https://github.com/aagrawal1022/codeakhada/issues/29)): section-by-section doubt chips, inline answers, the side rail and the doubt trail. Learner-submitted doubts and persisted explored marks are later issues and are listed at the end.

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
| Concept | `content/concepts/<slug>/index.mdx` | folder name, kebab-case | `title`, `summary`, `topics[]`, `difficulty` 1-5, `updatedAt` YYYY-MM-DD, `sources[]` (title, url, optional author and note; at least one unless `status: stub`), optional `status` `published` (default) or `stub` |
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
| `/concepts` | fully static; filtering is client-side | `listConcepts()` mapped to a serialisable list (title, summary, topics, difficulty, reading time, doubt questions) for `ConceptIndex`, which filters by topic and searches titles, summaries and doubt questions without a round trip; a matching doubt is listed under its card with a deep link. Stubs appear under "Coming soon". |
| `/concepts/[slug]` | fully static, `generateStaticParams` lists every concept; unknown slug → `notFound()` | `getConcept(slug)`: trail, header with reading time, the article split at its `##` sections with doubt chips after each, the side rail, related concepts, sources |
| `/` | the "Learn by your doubts" section is part of the static shell | `featuredDoubts(3)`: doubts with `featured: true`, newest concept first, falling back to the first doubts of published concepts. Popularity from explored counts replaces this once #36 has data. |

Deep links: `/concepts/sharding#doubt-sharding-in-nosql` lands on that doubt's chip in its first anchor section and opens the answer; `#choosing-a-shard-key` lands on that section. Both ids are the ones validation checked, so a link produced from frontmatter cannot 404 or scroll nowhere.

Neither page reads cookies or the clock. The slug is read inside a `<Suspense>` child (Next's instant-navigation rule for URL data) and every slug is in `generateStaticParams`, so the pages prerender completely.

## 4. MDX pipeline (`components/concepts/mdx.tsx`)

Choice: `@mdx-js/mdx` `evaluate` at render time, not `@next/mdx`. The graph loader already reads the files with `node:fs` to validate them, the article has to be split per section before rendering (one `evaluate` per section), and nothing MDX-related should reach the browser. `@next/mdx` would compile whole files as modules and could not interleave chips between sections.

Pipeline per body: remark-gfm → `remarkDiagram` (turns ```` ```mermaid ```` fences into `<Diagram code title />`) → rehype-slug → `@shikijs/rehype/core` with one shared highlighter (`highlighter.ts`: `github-dark-default`, a fixed language list, the JavaScript regex engine). The compile runs inside a `"use cache"` function keyed by the source string because Shiki's tokenizer calls `Date.now()`, which Cache Components reject in an uncached prerender; cached, it is computed once at build.

Components available in any body without an import: `Callout` (`kind="note|tip|warn"`, optional `title`), `Figure` (`next/image`, needs `width` and `height`), `Diagram` (client component; renders the Mermaid SVG after a dynamic `import("mermaid")`, and until then, or if mermaid is not loaded, shows the source in a `<pre>`; the mermaid bundle loads only on pages that have a diagram). Prose styles live in `globals.css` under `.prose-akhada`, shared with question prompts and extended for long-form text; the article column is 65ch wide.

## 5. Reading components (`components/concepts/`)

```
<ConceptReader>                         client: open + explored sets, hash sync
  <DoubtTrail />                        client: breadcrumb from sessionStorage
  <ConceptArticle>                      server: splitSections(body)
    intro <Mdx/>
    per section: <h2 id> <Mdx/> <DoubtChips items=[{answer: <DoubtAnswer/>}]/>
  <Sources/>
  <DoubtRail sections doubts />         client: sticky aside / bottom sheet
```

- `ConceptArticle` (server) splits the body with `splitSections()` (same scanner as validation, so ids match), renders the `##` heading itself with the validated id, renders each section body through `Mdx`, and after it a `DoubtChips` row with the doubts whose `anchors` include that section. A doubt anchored to several sections appears under each; its first anchor is **canonical** and carries the `id="doubt-<slug>"`.
- `DoubtChips` (client) renders one `<button aria-expanded aria-controls>` per doubt. Expanding renders the answer region *below* the row, so nothing above the chip moves, and writes `#doubt-<slug>` with `history.replaceState` (no scroll). Collapsing removes the hash if it was that doubt's.
- `DoubtAnswer` (server) is rendered once per chip instance and passed into the client component as a prop: the answer body via `Mdx`, "Keep going" links (`TrailLink`), "Also arises in" for the doubt's other sections, practice topics and the doubt's sources.
- `ConceptReader` holds two sets, `open` (expanded now) and `explored`, plus `signedIn`. On mount and on `hashchange` it opens the doubt named by `#doubt-<slug>`, which is how deep links and rail links open answers. Explored marks are described in §8.
- `DoubtRail`: on `lg` and up a sticky aside with "On this page" (sections) and "Doubts" (every doubt, a filled dot when explored, "n of m explored"). Below `lg` a fixed bottom bar with the same count that opens the list as a bottom sheet (`role="dialog"`); picking an item closes it. The article column reserves bottom padding so the bar covers nothing.
- `TrailLink` and `DoubtTrail`: a "Keep going" link inside the same concept only calls `show(slug)` and lets the browser scroll to the anchor. A link to another concept first writes `{ steps: [...previous, {Concept, /concepts/a}, {Question, /concepts/a#doubt-d}], to: "/concepts/b" }` to `sessionStorage` (`trail-store.ts`), then navigates. On the destination, `DoubtTrail` reads the store through `useSyncExternalStore` and shows "Sharding → Does sharding happen in NoSQL? → NoSQL data models" when `to` is the current page; otherwise it clears the stale trail. Following a crumb truncates the trail to the pairs before it; "Clear" empties it. Nothing is in the URL, so the pages stay static and shareable links stay clean.
- Reading time (`readingMinutes`, the article alone at 220 words a minute) is in the header. Sources are rendered by `Sources` for the concept and for each doubt.

Accessibility: chips are real buttons with `aria-expanded`/`aria-controls`; answer panels are `role="region"` labelled by the question; rail dots have `sr-only` text; the sheet is `aria-modal` with a full-screen close button behind it. The 375px viewport holds: chips wrap, tables scroll inside `.prose-akhada`, the bottom bar replaces the rail.

## 6. Related concepts, stubs and backlinks

A doubt may link to a concept that is not written yet. Rather than leave the link dead or forbid it, the target exists as a **stub**: `status: stub` in frontmatter, one short `##` section, no doubts, sources optional. The index lists stubs under "Coming soon" and the page shows a note. Every concept also carries `inbound`, the doubts elsewhere that link to it or to one of its doubts, computed while links are resolved; the page renders them as "Doubts that lead here", which on a stub is the way back. Promoting a stub means writing the article and doubts and dropping the `status` line; nothing else changes.

**Related concepts** (`buildRelated` in `content.ts`, rendered by `RelatedConcepts` at the end of every concept, stubs included) are derived, never hand-written. For concept A, every other concept B that shares a doubt with it: outbound, a doubt on A links to B or to one of B's doubts (shown as the doubt "on this page"); inbound, a doubt on B links to A or to one of A's doubts (shown as the doubt "in B"). Each connection names the doubt and deep-links to it, so the reader sees *why* the two are related. Ordered by number of connections, then title. Adding a `related:` line to any doubt file changes both pages' sections at the next build.

Navigation into the section: "Learn" in the site header (`PendingLink`, visible at every width) and the home page's three featured doubts. "Appeared on N days" on the index comes from `getPracticeDayCounts()` (§7).

## 7. Practice links

Questions can name the concept and doubt they practise (`questions.concept_slug`, `questions.doubt_slug`, migration 0004). Set in the admin question form (concept select, then a doubt select filtered to that concept) or in seed JSON (`concept`, `doubt`); both validate against the graph with `getConcept()` and refuse unknown slugs. The graph never reads the database at build time for links; it only resolves slugs it is given.

Two directions:

- **Question → doubt.** `PracticeBacklink` (`components/concepts/practice-backlink.tsx`) resolves the pair with `resolvePractice()` and renders "This tests Concept → Question". Shown on the locked `/play` screen after submission, on the admin question page, and, once #9 lands, under each explanation on the results page. Never during an open attempt.
- **Doubt → questions.** `lib/server/practice.ts` queries `challenge_questions` joined to published challenges and questions with the slug, **closed days only** (`challenge_date < today_utc`), cached with `"use cache"` and `cacheLife("hours")` so the static concept page is not made dynamic and the database is hit at most hourly per concept. `ConceptPractice` renders a "Practice" section at the end of a published concept (date, position, type, prompt, linking to that day's leaderboard until the results page exists); `DoubtPractice` renders the subset tied to one doubt inside its answer as "Practised on". Both are `<Suspense>` islands with a null fallback, so a concept with no practice yet shows nothing. `getPracticeDayCounts()` feeds "appeared on N days" on the index.

Because the cache lasts up to an hour, a question appears in Practice up to an hour after its day closes. A question's prompt is the only thing shown; the answer key is never queried here.

## 8. Coverage: explored marks per learner

A learner should see which doubts they have not asked themselves yet. Coverage is a map, not a gate.

- **What counts as explored.** An answer that has been at least a quarter visible for three seconds (`ExploreOnView`, an `IntersectionObserver` plus a timer around each open panel), or a manual tick in the rail. Opening and closing immediately does not count. Unticking in the rail removes the mark.
- **Where it is stored.** `doubt_progress` (migration 0005), one row per learner, concept and doubt, written by the Server Action `setDoubtExplored` after the session check. Guests are real users, so marks persist for them and survive linking Google.
- **How a static page shows per-user state.** The concept page stays prerendered. `ExploredLoader` is a server island inside `<Suspense>`: it calls `connection()`, reads the session and the learner's marks for this concept, and renders `ExploredHydrator`, a client component that pushes them into `ConceptReader`. Until it arrives the header shows the doubt count only; then "3 of 11 explored". Signed-out visitors keep marks in memory for the visit and see "sign in to keep your progress".
- **Writes are optimistic.** `setExplored` updates the set at once and calls the action in the background; a failed save is logged and the in-memory mark stays, which is the signed-out behaviour anyway.
- **Profile.** `/u/[handle]` has a "Learning" section: every published concept with "x of n doubts explored" and a bar, from `getCoverage(userId)`. Profiles are public, so coverage is public too.
- **Not yet.** Ranking "popular" doubts by how many learners explored them (replacing `featured`), and coverage on the index cards for the signed-in learner.

## 9. Ask a doubt

The curated doubt set is a guess at what readers will ask; what they actually ask is the product. Under every section of a published concept, `AskDoubt` offers "Ask a doubt about <section>". It opens a small form (10 to 500 characters). While typing, the box compares the words with the concept's existing doubt questions and, on two or more shared significant words, shows up to three "already answered on this page?" links that open the matching chip. Signed-out visitors are sent to sign in; a guest account is enough.

`submitDoubt` stores the row (`doubt_submissions`, [07](07-data-model-and-security.md)) after a session check and a rate limit of five per hour per user. The learner's own submissions on the concept arrive with the same server island that brings explored marks (`ExploredLoader` → `ExploredHydrator` → reader state `mine`) and render under the section they were asked on with a status: *waiting*, *answered*, *merged* or *dismissed*. An answer is shown only once the owner released it (status `answered` or `merged`); an unapproved AI draft stored on the row never reaches the asker.

The owner's side is the admin queue, documented in [06](06-admin.md): draft with Claude, edit, answer, and "Merge into content", which produces the doubt file text for a pull request. The graph is never written to from the app; a merged doubt enters the repo like any other, gets validated at build, and from then on appears as a chip for everyone.

## 10. SEO and sharing

Concept pages are the public, linkable surface of the site, so they carry the full set:

- **Metadata** (`generateMetadata` in `app/concepts/[slug]/page.tsx`): title, description from the summary plus the doubt count, keywords from topics, `alternates.canonical` (`/concepts/<slug>`, resolved against `metadataBase` = `NEXT_PUBLIC_SITE_URL`), Open Graph `article` with `modifiedTime` and tags, Twitter `summary_large_image`. Stubs are `noindex, follow` so a coming-soon page never outranks the concept that links to it. The index has the same for `/concepts`; the root layout sets `siteName` and the default card type.
- **Open Graph images**: `app/concepts/[slug]/opengraph-image.tsx` renders a 1200×630 PNG with `ImageResponse` (title, summary, topic strip, doubt count) and `app/concepts/opengraph-image.tsx` one for the index. Doubt deep links share the concept URL, so a shared `#doubt-…` link unfurls with the concept card. System sans-serif on purpose: the 500 KB edge bundle limit and no font fetch at request time.
- **JSON-LD** in the page: a `TechArticle` (headline, description, dateModified, keywords, citations from `sources`) and an `FAQPage` whose questions are the doubts and whose answers are the first 1200 characters of each answer as plain text (`lib/concepts/seo.ts`). Built from repo content only and serialised with `<` escaped.
- **Sitemap and robots**: `app/sitemap.ts` lists `/`, `/concepts`, every concept (`lastModified` from `updatedAt`, stubs at low priority) and `/leaderboard`; `app/robots.ts` allows everything except `/play`, `/admin`, `/settings`, `/auth/`, `/login` and points at the sitemap. Closed-day leaderboards and profiles join the sitemap with #23.

## 11. Adding content

1. New concept: create `content/concepts/<slug>/index.mdx` with the frontmatter above and at least one `##` section. Keep heading text plain (no inline code or links) so the derived id is predictable.
2. New doubt: create `content/concepts/<slug>/doubts/<doubt-slug>.mdx`. Anchor it to the section ids where the doubt arises (the first anchor is where its deep link lands) and link it onward to at least one concept or doubt. Two to six paragraphs that resolve that one doubt.
   Diagrams: a ```` ```mermaid Title ```` fence. Code: a fence with one of the languages in `highlighter.ts`. Asides: `<Callout kind="tip" title="…">`. Images: put the file under `public/concepts/<slug>/` and use `<Figure src alt width height caption />`.
3. Run `npm run concepts:check`. Fix every line it prints.
4. Credit sources in frontmatter. Link, never copy.

## 12. Not yet built (tracked)

