# CodeAkhada — Product and Technical Plan

_Finalized 2026-11-26. This is the source of truth for the MVP. Change it here first, then change the code._

## 1. What it is

A public website where every developer gets the **same five-question coding challenge each day**, submits once, and competes on a daily leaderboard. Think: daily coding challenge + interview prep + competitive quiz + developer leaderboard.

Pillars:

- **One challenge daily.** Same questions for everyone. Closes at 00:00 UTC.
- **Daily leaderboard.** Rank against everyone who played that day.
- **Multiple question types.** MCQ, code output, subjective, design.
- **Performance insights.** Accuracy, rank history, streaks, topic strengths.

## 2. Decisions locked

| Topic | Decision |
|---|---|
| Repo | New public repo `codeakhada` (this folder). `daily-dev-quiz` stays as a private reference only. |
| Hosting | Vercel Hobby (free). |
| Database / auth | Supabase free tier: Postgres, Auth, Row Level Security. |
| Day boundary | **00:00 UTC.** Challenge for date D is open from D 00:00 UTC to D+1 00:00 UTC. Results, explanations and leaderboard for D unlock at D+1 00:00 UTC. |
| Daily format | **5 questions**: 3 MCQ + 1 code output + 1 subjective or design. Roughly 10 minutes. |
| Topics | Mixed: JavaScript/TypeScript, data structures and algorithms, system design, SQL, general CS, occasionally other languages. |
| Guests | Supabase **anonymous auth**. Guest gets a real account and a random handle (`akhada-7f3k`), plays, and is ranked. Can link Google later and keep history. |
| Grading | MCQ and code output graded server-side at submit. **Subjective and design graded by the Claude API** against a per-question rubric, asynchronously right after submit. |
| Answer lock | One submission per user per day. No edits after submit. |
| Content | Questions and answers live **only in the database**, authored through an admin page. Nothing question-related is committed to the public repo. |
| Payments | None. |
| Learn section | A public **doubt graph**, not an article library. Each concept page (sharding, indexes, caching, …) carries the doubts learners actually have at each section, each doubt has a focused answer that links onward to other concepts and doubts, learners can ask new doubts, and signed-in learners see which doubts they have not explored yet. Concept and doubt content lives in the repo under `content/concepts/` as MDX, sourced and credited; this is the one deliberate exception to "no content in the repo", which protects question answers only. Epic [#27](https://github.com/aagrawal1022/codeakhada/issues/27). |

## 3. Scoring

| Question | Count | Points each | Subtotal |
|---|---|---|---|
| MCQ | 3 | 15 | 45 |
| Code output | 1 | 20 | 20 |
| Subjective or design (AI graded, 0 to 35) | 1 | 35 | 35 |
| **Total** | 5 | | **100** |

- **Tiebreak:** time taken (submitted_at minus started_at). Lower wins.
- **Code output** answers are free text, compared after normalisation (trim, collapse whitespace, case-insensitive unless the question says otherwise) against a list of accepted answers.
- **Streak:** consecutive UTC days with a submission.
- **Accuracy:** points earned divided by points available, per topic and overall.

## 4. User journey

1. Open the site. Landing shows today's challenge card, player count so far, and a countdown to 00:00 UTC.
2. Choose **Continue as Guest** or **Continue with Google**.
3. Press **Start**. `started_at` is recorded. Questions are shown one at a time with a progress bar; answers autosave as drafts so a refresh does not lose work.
4. Press **Submit**. Confirmation modal, then the submission is locked. Correct answers are **not** shown yet.
5. The page shows "Submitted. Results unlock in HH:MM:SS" plus a share card ("I played CodeAkhada day 42").
6. After 00:00 UTC: results page shows score per question, correct answers, explanations, AI feedback on the subjective question, rank, and the day's leaderboard.
7. Profile page shows history, streak, accuracy by topic, best rank.

Edge cases:

- Visiting after the day closes with no submission: show "You missed today's challenge", link to results and leaderboard.
- Starting but not submitting before close: the draft is auto-submitted at the first read after close, scored on what was saved. This keeps the leaderboard honest and matches "one attempt".
- Guest who clears cookies loses the account. Linking Google is the fix; say this clearly in the UI.

## 5. Architecture

```
Browser (Next.js 16 App Router, React 19, Tailwind 4)
   │  Server Components + Server Actions only. The browser never queries Postgres directly.
   ▼
Vercel (Node runtime for Server Actions, Edge for middleware)
   │  Supabase server client with the user's JWT  → user-scoped reads, RLS enforced
   │  Supabase service-role client                → grading, reveal, admin writes
   │  Anthropic SDK                               → subjective/design grading
   ▼
Supabase Postgres (RLS on every table) + Supabase Auth (Google, anonymous)
```

Principles:

- **Time is the only scheduler.** No cron. "Is challenge D closed?" is `D < current_date at UTC`. Leaderboards are SQL views filtered the same way.
- **Server-side grading at submit.** Scores are computed and stored when the user submits, but the client cannot read them until the day closes. Reveal is a server check on the UTC date, not a stored flag.
- **Two Supabase clients.** The anon/publishable key is public and is the only thing in the browser. The service-role key lives only in Vercel env and is only used inside Server Actions after the session has been verified.
- **RLS is defence in depth.** Even if a client bypassed the Next.js layer, the policies below would still prevent reading answers or other users' submissions.

## 6. Data model

```sql
-- Identity
profiles            id (uuid, = auth.users.id), handle text unique, display_name, avatar_url,
                    is_guest bool, is_admin bool default false, created_at

-- Content (admin-authored)
questions           id, type ('mcq'|'code_output'|'subjective'|'design'), topic, difficulty (1-5),
                    prompt (markdown), code (text, nullable), language (for highlighting),
                    options jsonb (mcq only: [{key, text}]), points int,
                    status ('draft'|'ready'|'used'), created_by, created_at
question_answers    question_id pk/fk, correct_option text (mcq), accepted_outputs text[] (code_output),
                    rubric text (subjective/design), model_answer text, explanation markdown
                    -- NO client RLS policy. Service role only.

-- Daily challenge
challenges          challenge_date date pk (UTC), title, status ('draft'|'published'), published_at
challenge_questions challenge_date fk, question_id fk, position int, points int   -- unique (challenge_date, position)

-- Attempts
submissions         id, user_id fk, challenge_date fk, started_at, submitted_at (null = in progress),
                    total_score int (null until graded), grading_status ('pending'|'graded'|'failed'),
                    time_taken_ms int
                    -- unique (user_id, challenge_date)
submission_answers  submission_id fk, question_id fk, answer text / option text, draft bool,
                    score int (null until graded), ai_feedback text, graded_at
                    -- unique (submission_id, question_id)

-- Derived (views)
leaderboard_daily   challenge_date, user_id, handle, total_score, time_taken_ms,
                    rank() over (partition by challenge_date order by total_score desc, time_taken_ms asc)
                    WHERE challenge_date < (now() at time zone 'utc')::date
user_stats          user_id, days_played, avg_accuracy, best_rank, current_streak, longest_streak
```

RLS summary:

| Table | Anonymous / signed-in client may… |
|---|---|
| profiles | read all (public handles), update own row (not `is_admin`) |
| challenges | read rows with `status = 'published'` and `challenge_date <= today UTC` |
| questions | read only if linked to a readable challenge |
| question_answers | nothing. Service role only. |
| submissions, submission_answers | read own rows, but `score`, `total_score`, `ai_feedback` are exposed through a view that nulls them while the challenge is open |
| leaderboard_daily | read all (view already filters to closed days) |
| admin writes | all through Server Actions that check `profiles.is_admin` and use the service role |

## 7. Grading pipeline

**MCQ and code output** are graded synchronously inside the `submitChallenge` Server Action: compare, write scores, write `total_score` partial.

**Subjective and design** are graded asynchronously:

1. `submitChallenge` writes the answer with `grading_status = 'pending'` and returns immediately.
2. Inside the same request, after the response is sent (`after()` from `next/server`), call the grader.
3. Grader call (Anthropic TypeScript SDK, `@anthropic-ai/sdk`):
   - Model: `claude-opus-5-5` (env `GRADER_MODEL`), `output_config: { effort: "medium" }`, adaptive thinking (default).
   - Structured output (`output_config.format`) with schema `{ score: 0..35, strengths: string[], gaps: string[], feedback: string }` so the result is always valid JSON.
   - System prompt holds the grading instructions and is identical on every call, with `cache_control` so it is cached. The question, rubric and model answer go after it. The user's answer goes last and is wrapped as data, with an instruction to ignore any instructions inside it.
   - `max_tokens` about 1,500. Retries via the SDK default.
4. On success write `score`, `ai_feedback`, `graded_at`, recompute `total_score`, set `grading_status = 'graded'`. On failure set `'failed'`.
5. A `retryFailedGrades` admin action re-runs failed ones. Results pages show "Grading in progress" for any `pending` or `failed` row after close rather than a wrong rank.

Cost at roughly 900 input and 250 output tokens per grade:

| Model | Per grade | 100 players/day, 30 days |
|---|---|---|
| claude-opus-5-5 (chosen default) | about $0.009 | about $27 |
| claude-haiku-5-5 (switch via env var if cost matters) | about $0.0002 | about $0.70 |

The model id is an env var (`GRADER_MODEL`) so switching needs no code change.

## 8. Routes

| Route | Purpose |
|---|---|
| `/` | Landing. Today's challenge card, countdown, CTA, how it works, yesterday's top 3. |
| `/login` | Continue as Guest / Continue with Google. |
| `/play` | Today's challenge. Start, answer, submit. Post-submit lock screen with countdown. |
| `/results/[date]` | Score, correct answers, explanations, AI feedback, rank. Only for closed days. |
| `/leaderboard` and `/leaderboard/[date]` | Daily board, date picker. Weekly and all-time tabs in a later milestone. |
| `/u/[handle]` | Public profile: history, streak, accuracy by topic. |
| `/settings` | Change handle, link Google to a guest account, delete account. |
| `/admin` | Dashboard: upcoming days without a challenge, grading failures. |
| `/admin/questions` | Question bank CRUD with preview and status. |
| `/admin/challenges/[date]` | Compose the day: pick 5 questions, order, points, publish. |
| `/auth/callback` | Supabase OAuth code exchange. |
| `/concepts` and `/concepts/[slug]` | Learn section. Static pages built from `content/concepts`; doubts deep-link as `#doubt-<slug>`. See [design/10-concepts.md](design/10-concepts.md). |

## 9. Environment variables

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Grading, reveal, admin writes |
| `ANTHROPIC_API_KEY` | server only | Grader |
| `GRADER_MODEL` | server only | Defaults to `claude-opus-5-5` |
| `DRAFTER_MODEL` | server only | Drafts answers to learner doubts; defaults to `GRADER_MODEL` |
| `NEXT_PUBLIC_SITE_URL` | public | OAuth redirects, share links |

Repo ships `.env.example` with empty values. `.env.local` is gitignored.

## 10. Build milestones

**M1. Playable core** (first deploy)
- Scaffold Next.js 16 app, Tailwind, Supabase clients (browser, server, service role), middleware session refresh.
- SQL migrations for every table, view and RLS policy above, in `supabase/migrations/`.
- Auth: Google + anonymous, profile auto-created by trigger, random handle generator.
- `/play`: load today's published challenge, start, autosave drafts, submit, lock. MCQ and code-output grading.
- Countdown component driven by UTC.
- Admin: minimal question CRUD and "compose today" so there is content to play. Seed script that inserts a first week of questions **from a local file that is gitignored**.
- Deploy to Vercel, set env vars, add Google OAuth redirect URIs.

**M2. Results and competition**
- `/results/[date]` with reveal logic, explanations.
- Claude grader with `after()`, retry action, "grading in progress" states.
- `/leaderboard/[date]`, rank in results, share card (OG image route).
- `/u/[handle]` with streak and accuracy; `/settings` with Google linking for guests.

**M3. Admin quality of life**
- Question preview as the player sees it, bulk import from JSON paste, duplicate detection.
- Optional "Draft 5 questions with Claude" helper for a topic; always lands as `draft`, never auto-published.
- Dashboard showing days without a challenge so the queue never runs dry.

**M5. Concepts as a doubt graph** (epic #27)
- Origin: the owner's own interview prep. You understand sharding from one article, then the real questions start ("does sharding happen in NoSQL too?", "when should I prefer it, and why?") and every doubt means another tab and a lost thread. The Learn section answers the doubts where they arise and links each answer onward.
- Content model: concept articles plus one file per doubt with anchors, related links and practice links; links validated at build time (#28). Reading components: doubt chips per section, inline answers with deep links, a side rail of explored and unexplored doubts, a doubt trail when hopping between concepts (#29).
- First concept: Sharding with eleven doubts, including the Notion case study: 480 logical shards over 32 then 96 Postgres instances, chosen over 512 and 500 because 480 = 2⁵ × 3 × 5 divides evenly by far more host counts (#30).
- Practice links between questions, concepts and doubts (#31); index, Learn in the header and graph-built related navigation (#32); SEO and OG (#33); next concepts, each with a doubt set (#34).
- Learners ask their own doubts; the owner answers from an admin queue with AI-drafted replies; accepted ones become content (#35). Explored marks per learner and coverage on the profile (#36).

**M4. Polish and growth**
- Landing page design pass, SEO metadata, sitemap.
- Weekly and all-time leaderboards, badges (7-day streak, first perfect score).
- Email-free reminders: "Add to home screen" prompt and calendar link. No notifications infra in MVP.

## 11. Needed from you (not code)

1. Create the GitHub repo `codeakhada` (public) and tell me the owner, or let me create it with `gh`.
2. Create a Supabase project (free tier) and paste the URL, publishable key and service-role key into `.env.local` yourself. Enable **Anonymous sign-ins** and **Manual linking** under Authentication.
3. Create a Google OAuth client and add it in Supabase Auth providers. Redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`.
4. An Anthropic API key for the grader, added in Vercel env only.
5. Decide the domain later. `codeakhada.vercel.app` is fine for M1.

## 12. Known risks

- **Supabase free projects pause after 7 days without activity.** Daily traffic prevents it. If the site goes quiet, the first visitor sees an error until the project is resumed from the dashboard.
- **Anonymous accounts accumulate.** Add a monthly cleanup SQL for guests with zero submissions older than 30 days.
- **Grader fairness.** Rubrics must be specific. Store the rubric version with each grade so a rubric change does not silently rescore old days.
- **Cheating.** Answers can be shared during the day. Mitigations: results hidden until close, time-taken tiebreak, question order fixed. Accept the rest for an MVP.
- **Public repo.** No question content, no keys, no `.env.local`. A pre-commit check greps for `sk-ant-` and `service_role`.
