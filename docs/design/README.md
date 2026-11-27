# CodeAkhada design docs

These documents explain what actually happens when each route or Server Action is called. They describe the code on `main`; when a flow changes, the matching doc changes in the same pull request. Product decisions live in [../PLAN.md](../PLAN.md), folder rules in [../CODE_STRUCTURE.md](../CODE_STRUCTURE.md), hard rules in [../../CLAUDE.md](../../CLAUDE.md).

| Doc | Answers |
|---|---|
| [01 Request lifecycle](01-request-lifecycle.md) | What runs, in what order, when any HTTP request reaches Vercel. Proxy, session refresh, static shell, Suspense, Server Actions, the two Supabase clients, cache-components rules. |
| [02 Auth](02-auth.md) | Guest sign-in, Google sign-in, the OAuth callback, linking a guest to Google, sign-out, how a profile gets created. |
| [03 Play and submit](03-play-and-submit.md) | The four states of `/play`, start, autosave, submit, locking, concurrency and what the client is allowed to see. |
| [04 Grading pipeline](04-grading-pipeline.md) | Deterministic grading for MCQ and code output, the Claude grader for subjective and design, failure and retry semantics, cost. |
| [05 Day rollover and results](05-day-rollover-and-results.md) | The 00:00 UTC boundary, why there is no cron, which views unlock what and when. |
| [06 Admin](06-admin.md) | Question lifecycle, the day composer, publish and unpublish guards, preview, seeding. |
| [07 Data model and security](07-data-model-and-security.md) | Tables, views, the RLS matrix, key handling, what the browser can ever read. |
| [08 Deployment and operations](08-deployment-and-ops.md) | Vercel, Supabase, env vars, migrations, config push, seeding, CLI gotchas, free-tier caveats. |
| [09 API reference](09-api-reference.md) | Every Server Action and route handler: auth required, inputs, side effects, returns, error cases. |
| [10 Concepts](10-concepts.md) | The Learn section as a doubt graph: concept and doubt files under `content/concepts`, build-time link validation, the static `/concepts` routes, how content is added. |

## System context

```mermaid
flowchart LR
  B[Browser<br/>React 19 client components]
  V[Vercel bom1<br/>Next.js 16 App Router<br/>proxy.ts · Server Components · Server Actions]
  SA[Supabase Auth<br/>Google · anonymous]
  DB[(Supabase Postgres ap-south-1<br/>RLS · definer views · triggers)]
  AI[Anthropic API<br/>claude-opus-5-5 grader]

  B -- HTTPS page loads and action POSTs --> V
  B -. auth cookies only .-> SA
  V -- user JWT, RLS applies --> DB
  V -- service role, after session check --> DB
  V -- signInAnonymously / OAuth / exchangeCode --> SA
  V -- messages.parse, structured output --> AI
  SA -- insert auth.users → trigger --> DB
```

Three principles explain most of the design:

1. **The browser never queries Postgres.** Reads happen in Server Components, writes in Server Actions. The browser Supabase client exists only so auth cookies can be set and read.
2. **Time is the only scheduler.** A challenge day is a UTC date. "Open", "closed" and "results visible" are comparisons against `today_utc()` in SQL and `todayUtc()` in TypeScript. Nothing runs at midnight.
3. **Answers are secret until close, by construction.** The answer key lives in `question_answers`, which no client role can read. Scores reach the client only through views whose `WHERE` clause requires the day to be over.

## Reading order for a new contributor

1. [01 Request lifecycle](01-request-lifecycle.md), then [07 Data model and security](07-data-model-and-security.md).
2. [03 Play and submit](03-play-and-submit.md) and [04 Grading pipeline](04-grading-pipeline.md), the heart of the product.
3. [09 API reference](09-api-reference.md) as a lookup table while coding.
