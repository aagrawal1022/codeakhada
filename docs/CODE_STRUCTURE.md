# Code structure guidelines

This file says where code goes and how modules may depend on each other. [PLAN.md](PLAN.md) says what the product does. [design/](design/README.md) explains what happens at runtime for every route and action. [../CLAUDE.md](../CLAUDE.md) holds the hard rules.

## Folder layout

```
codeakhada/
├── app/                         Routes only. Thin: fetch data, render components.
│   ├── layout.tsx               Root layout: fonts, theme, nav shell
│   ├── globals.css              Tailwind import + design tokens
│   ├── page.tsx                 Landing (today's card, countdown, how it works)
│   ├── login/page.tsx           Continue as Guest / Continue with Google
│   ├── auth/callback/route.ts   Supabase OAuth code exchange
│   ├── play/page.tsx            Today's challenge (start, answer, submit, locked state)
│   ├── results/[date]/page.tsx  Score, explanations, AI feedback, rank (closed days only)
│   ├── leaderboard/
│   │   ├── page.tsx             Redirects to yesterday's board
│   │   └── [date]/page.tsx      Daily board for one date
│   ├── u/[handle]/page.tsx      Public profile and insights
│   ├── settings/page.tsx        Handle, link Google, delete account
│   ├── admin/
│   │   ├── layout.tsx           Admin gate (redirects non-admins)
│   │   ├── page.tsx             Dashboard: upcoming gaps, grading failures
│   │   ├── questions/           Question bank CRUD
│   │   └── challenges/[date]/   Compose and publish a day
│   └── api/og/route.tsx         Share-card image (M2)
│
├── actions/                     Server Actions. The only write path.
│   ├── auth.ts                  signInAsGuest, signInWithGoogle, signOut, linkGoogle
│   ├── challenge.ts             startChallenge, saveDraftAnswer, submitChallenge
│   ├── profile.ts               updateHandle, deleteAccount
│   └── admin/
│       ├── questions.ts         createQuestion, updateQuestion, archiveQuestion
│       ├── challenges.ts        composeChallenge, publishChallenge
│       └── grading.ts           retryFailedGrades
│
├── components/                  Reusable UI. No data fetching, no Supabase imports.
│   ├── ui/                      Primitives: Button, Card, Badge, Countdown, CodeBlock
│   ├── challenge/               QuestionCard, McqOptions, CodeOutputInput, FreeTextAnswer, ProgressBar
│   ├── results/                 ScoreSummary, QuestionReview, AiFeedback
│   ├── leaderboard/             LeaderboardTable, RankBadge
│   ├── profile/                 StatsGrid, StreakCalendar, TopicAccuracy
│   ├── admin/                   QuestionForm, ChallengeComposer, QuestionPreview
│   └── concepts/                Mdx pipeline (+Callout, Figure, Diagram, highlighter), ConceptArticle, DoubtChips, DoubtAnswer, DoubtRail, DoubtTrail, ConceptReader
│
├── lib/                         Pure logic and infrastructure. No React except in lib/supabase/client.ts.
│   ├── supabase/
│   │   ├── client.ts            Browser client (anon key). Auth only.
│   │   ├── server.ts            Server client bound to the request cookies (RLS applies)
│   │   ├── proxy.ts             Session refresh used by /proxy.ts
│   │   └── database.types.ts    Generated. Never hand-edit.
│   ├── server/                  Service-role and secret-bearing code. `import "server-only"`.
│   │   ├── admin-client.ts      Service-role Supabase client
│   │   ├── grader.ts            Claude grading call (structured output)
│   │   ├── practice.ts          "use cache" queries: closed-day questions per concept, day counts
│   │   ├── progress.ts          explored marks per learner, coverage per concept
│   │   ├── doubt-queries.ts     learner doubt submissions: queue, own, open count
│   │   ├── doubt-drafter.ts     Claude draft for a learner doubt (structured output)
│   │   └── env.ts               Typed, validated server env
│   ├── challenge/
│   │   ├── date.ts              todayUtc(), isChallengeClosed(), msUntilClose(), parseDateParam()
│   │   ├── scoring.ts           gradeMcq(), gradeCodeOutput(), normaliseOutput(), totalScore()
│   │   └── types.ts             QuestionType, PlayerQuestion (no answers), ResultQuestion (with answers)
│   ├── auth/
│   │   ├── session.ts           getSession(), requireUser(), requireAdmin()
│   │   └── handle.ts            generateGuestHandle(), validateHandle()
│   ├── concepts/                Learn section content graph (reads content/ with node:fs, server only)
│   │   ├── schema.ts            zod frontmatter schemas, link grammar, href helpers
│   │   ├── sections.ts          splitSections(): "##" chunks with rehype-slug-compatible ids, reading time
│   │   ├── remark-diagram.ts    ```mermaid fences → <Diagram>
│   │   └── content.ts           loadGraph(), listConcepts(), getConcept(), validateGraph()
│   └── utils/                   cn(), formatDuration(), ordinal()
│
├── supabase/
│   ├── config.toml              Supabase CLI config
│   ├── migrations/              0001_init.sql, 0002_rls.sql, ... Append only.
│   └── seed/                    *.local.json only, gitignored. Loaded by scripts/seed.ts.
│
├── content/
│   └── concepts/<slug>/         index.mdx (article) + doubts/<doubt>.mdx; the only content in the repo
│
├── scripts/
│   ├── seed.ts                  Reads supabase/seed/*.local.json, inserts via service role
│   └── validate-concepts.ts     prebuild: fails the build on a broken concept graph
│
├── docs/                        PLAN.md, CODE_STRUCTURE.md, design/ (runtime flows), ADRs as docs/adr/NNNN-title.md
├── proxy.ts                     Next.js 16 request proxy: refresh Supabase session cookie
├── CLAUDE.md                    Rules for AI assistants and humans
└── .env.example                 Every env var with an empty value and a comment
```

## Dependency direction

```
app/  →  actions/  →  lib/server/  →  lib/supabase, lib/challenge, lib/auth
app/  →  components/  →  lib/utils, lib/challenge/types
app/, components/concepts/  →  lib/concepts  (server components only; it reads the filesystem)
components/  ✗  actions/   (components receive actions as props from pages)
components/  ✗  lib/supabase, lib/server
lib/challenge, lib/utils  ✗  anything in app/, actions/, components/ (pure, testable)
```

Rules of thumb:

- A page may import from `actions/`, `components/`, `lib/`. It should not contain business logic; if a page grows past about 80 lines, move logic into `lib/` or a component.
- A Server Action validates input (zod), checks auth (`requireUser` / `requireAdmin`), calls `lib/` functions, and returns a plain result object. It never renders.
- `lib/challenge/` and `lib/utils/` are pure TypeScript with no I/O, so they can be unit tested without Supabase.
- `lib/server/` is the only place that reads `SUPABASE_SERVICE_ROLE_KEY` or `ANTHROPIC_API_KEY`.

## Data flow for the two critical paths

**Playing today's challenge**

```
/play (Server Component)
  → requireUser()
  → getTodayChallengeForPlayer(): questions WITHOUT answers (PlayerQuestion[])
  → existing submission? render locked state : render <ChallengeRunner>
<ChallengeRunner> ("use client")
  → saveDraftAnswer(questionId, answer) on each change (debounced)
  → submitChallenge() on submit
actions/challenge.ts submitChallenge
  → requireUser, zod validate
  → service role: read question_answers for today, grade MCQ + code output (lib/challenge/scoring)
  → write scores, mark submitted_at, time_taken_ms
  → after(): lib/server/grader.ts for subjective/design, write ai score + feedback
  → return { ok: true }  (no scores in the response)
```

**Viewing results**

```
/results/[date]
  → parseDateParam(date) → 404 if invalid
  → isChallengeClosed(date) ? continue : redirect to /play or show "unlocks in"
  → service role: submission + answers + question_answers + rank from leaderboard_daily
  → render <ScoreSummary>, <QuestionReview> per question
```

## Naming

| Thing | Convention | Example |
|---|---|---|
| Files and folders | kebab-case | `code-output-input.tsx` |
| React components | PascalCase, default export matches file | `CodeOutputInput` |
| Server Actions | camelCase verbNoun | `submitChallenge` |
| lib functions | camelCase, pure verbs | `isChallengeClosed` |
| DB tables and columns | snake_case plural tables | `submission_answers.graded_at` |
| SQL migrations | `NNNN_short_description.sql` | `0003_leaderboard_view.sql` |
| Env vars | SCREAMING_SNAKE, `NEXT_PUBLIC_` only if safe in browser | `GRADER_MODEL` |
| Dates in URLs and DB | ISO `YYYY-MM-DD`, always UTC | `/results/2026-11-26` |

## Question types and their shapes

```ts
type QuestionType = "mcq" | "code_output" | "subjective" | "design";

// Sent to the player while the challenge is open. No answer fields.
interface PlayerQuestion {
  id: string; type: QuestionType; position: number; points: number;
  topic: string; prompt: string; code: string | null; language: string | null;
  options: { key: string; text: string }[] | null;   // mcq only
}

// Sent only after close.
interface ResultQuestion extends PlayerQuestion {
  correctOption: string | null; acceptedOutputs: string[] | null;
  modelAnswer: string | null; explanation: string;
  yourAnswer: string | null; yourScore: number | null; aiFeedback: string | null;
}
```

Adding a question type means: a renderer in `components/challenge/`, a grader branch in `lib/challenge/scoring.ts` or `lib/server/grader.ts`, a row in the admin `QuestionForm`, and a note in PLAN.md section 3.

## Error handling

- Server Actions return `{ ok: false, error: string }` with a user-safe message. Log the real error with `console.error` (Vercel captures it).
- Pages use `notFound()` for bad params and `redirect()` for auth. `app/error.tsx` and `app/not-found.tsx` give friendly fallbacks.
- Grader failures never block submission. They set `grading_status = 'failed'` and are retried from the admin dashboard.

## Styling

- Tailwind 4 with tokens in `globals.css` (`--color-bg`, `--color-surface`, `--color-accent`, ...). Dark theme by default; light later.
- Mobile first. Every page must work at 375px wide.
- Code shown to players is rendered with Shiki on the server, in `components/ui/code-block.tsx`.

## Git

- Branch `main` deploys to production on Vercel. Feature work on short-lived branches, squash-merged.
- Never commit `.env*`, `supabase/seed/*.local.json`, or anything matching `sk-ant-`.
