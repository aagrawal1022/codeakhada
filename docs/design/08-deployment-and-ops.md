# 08 · Deployment and operations

## Topology

| Piece | Where | Notes |
|---|---|---|
| App | Vercel project `codeakhada`, team `learn-40b8`, functions pinned to `bom1` (`vercel.json`) | Production = `main`. Preview deployments per branch. |
| Database and auth | Supabase project `bqqjvoqlcupicaxuuoax`, region `ap-south-1`, Postgres 17 | Free tier. One project for prod; local dev points at the same project. |
| Source | `github.com/aagrawal1022/codeakhada`, public | Vercel deploys on push to `main`. |
| Domain | `codeakhada.vercel.app` | Custom domain later: add to Vercel and to Supabase `additional_redirect_urls` + `site_url`. |

```mermaid
flowchart LR
  Dev[Developer] -- git push main --> GH[GitHub]
  GH -- webhook --> VC[Vercel build: next build]
  VC -- deploy --> Prod[codeakhada.vercel.app]
  Dev -- supabase db push --remote --> SB[(Supabase)]
  Dev -- supabase config push --> SB
  Dev -- npm run seed --> SB
  Prod --> SB
```

Schema and app deploy independently. Order for a change that needs both: ship the migration first (additive), then the code that uses it.

## Environment variables

| Name | Scope | Source of value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | all | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | all | `supabase projects api-keys --remote=<ref>` (publishable) |
| `SUPABASE_SERVICE_ROLE_KEY` | server | `supabase projects api-keys --remote=<ref> --reveal` (secret). Without `--reveal` the CLI prints a masked key of the same shape that fails with 401. |
| `ANTHROPIC_API_KEY` | server | Anthropic console. Unset = AI grading marked failed, nothing else breaks. |
| `GRADER_MODEL` | server | default `claude-opus-5-5` |
| `NEXT_PUBLIC_SITE_URL` | all | `https://codeakhada.vercel.app` in production, `http://localhost:3000` in development. Drives OAuth `redirectTo`. |
| `SUPABASE_DB_PASSWORD` | local only | generated at project creation, needed for `supabase link` |

Set on Vercel with `vercel env add NAME --environment production --value … [--sensitive]` for each of production, preview, development. Local copy in `.env.local` (gitignored).

## Database changes

1. Add `supabase/migrations/NNNN_description.sql`. Never edit an applied file.
2. `SUPABASE_YES=1 supabase db push --remote` (without `--remote` the CLI targets a local Docker stack).
3. `npm run db:types` to regenerate `lib/supabase/database.types.ts`, commit both.
4. If the change touches RLS, re-read the matrix in [07](07-data-model-and-security.md) and update it.

Auth and API settings live in `supabase/config.jsonc` and are applied with `supabase config diff` then `SUPABASE_YES=1 supabase config push`. Dashboard edits to those settings will be overwritten by the next push, so change the file, not the dashboard. Provider secrets (Google client secret) are the exception: set them in the dashboard or via `env()` references in the config.

## Content

`npm run seed [filter]` imports `supabase/seed/*.local.json`. Keep those files out of git and back them up elsewhere; they are the only copy of question text outside the database. Admin UI edits are not reflected back into the JSON.

## Local development

```bash
cp .env.example .env.local   # fill values
supabase link --project-ref bqqjvoqlcupicaxuuoax
npm run dev
```

Local dev uses the production database. Be careful with destructive admin actions; there is no staging project yet (tracked as a ticket to add a second Supabase project when traffic justifies it).

Browser pane: the Claude desktop app reads `.claude/launch.json` from the session root (`github-aa/`), where `codeakhada-dev` is defined on port 3000.

## Build gates

`npm run build` must pass before push. The build fails, by design, when:

- a Server Component reads `new Date()` or cookies outside a Suspense boundary or before `connection()` (cache components rule);
- TypeScript errors exist (`next typegen` runs first and generates `PageProps`/`LayoutProps`).

`npm run lint` and `npm run typecheck` are the quick local checks.

## Observability

- Vercel function logs capture every `console.error` from Server Actions and the grader, tagged with the action name.
- Supabase dashboard: Auth users, table editor, SQL editor, API logs.
- No alerting yet. A health check and uptime ping are a tracked ticket.

## Free-tier caveats

- Supabase pauses projects after about a week without activity. Daily players prevent that; after a quiet spell, resume from the dashboard.
- Anonymous users accumulate. A periodic cleanup of guests with no submissions older than 30 days is a tracked ticket.
- Vercel Hobby: 100 GB bandwidth, serverless execution limits apply to `after()` grading too (the grader has a 90 s SDK timeout to stay inside them).

## Rollback

App: redeploy the previous Vercel deployment from the dashboard or `vercel rollback`. Database: migrations are forward-only; write a compensating migration. Content: re-run the seed or fix in admin.

## Indexing

`app/robots.ts` and `app/sitemap.ts` are generated from `NEXT_PUBLIC_SITE_URL`, so that variable must be the public origin in every environment that should be indexed (production only; previews inherit the production value and may advertise production URLs, which is harmless). Concept pages ship Open Graph images from `opengraph-image.tsx` files; see [10](10-concepts.md) §10.
