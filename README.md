# CodeAkhada

One coding challenge a day. Same five questions for every developer, one attempt, results and a leaderboard at 00:00 UTC.

- Daily challenge: 3 MCQ, 1 code output, 1 subjective or design question
- Daily leaderboard with time-taken tiebreak
- Guest play with anonymous accounts, or sign in with Google
- Performance insights: accuracy, streaks, rank history

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, RLS) · Anthropic SDK · Vercel

## Docs

- [docs/PLAN.md](docs/PLAN.md): product decisions, data model, grading pipeline, milestones
- [docs/CODE_STRUCTURE.md](docs/CODE_STRUCTURE.md): folder layout, dependency rules, naming
- [CLAUDE.md](CLAUDE.md): hard rules for contributors and AI assistants

## Local setup

```bash
npm install
cp .env.example .env.local      # fill Supabase + Anthropic values
supabase link --project-ref <ref>
supabase db push
npm run dev
```

Questions and answers live only in the database. This repository contains no challenge content.

## License

MIT
