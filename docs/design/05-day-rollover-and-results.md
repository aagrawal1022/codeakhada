# 05 · Day rollover and results

There is no scheduler. The system has no notion of "the rollover happened"; it only has "what is today's UTC date right now", asked on every request in two places that must agree:

- SQL: `public.today_utc()` → `(now() at time zone 'utc')::date`
- TypeScript: `todayUtc()` in `lib/challenge/date.ts`

```mermaid
timeline
  title One challenge day D
  D 00:00 UTC : challenges row for D becomes readable (status=published, date<=today)
              : /play serves D
  D 00:00 to D+1 00:00 : starts, autosaves, submits for D
                        : leaderboard_daily hides D (date < today is false)
                        : my_results hides D
  D+1 00:00 UTC : D is "closed" (D < today)
                : leaderboard_daily and my_results include D
                : /play serves D+1 if published, else "No challenge yet"
```

## Definitions (`lib/challenge/date.ts`)

| Function | Meaning |
|---|---|
| `todayUtc()` | `YYYY-MM-DD` of now in UTC |
| `isChallengeOpen(d)` | `d === today` |
| `isChallengeClosed(d)` | `d < today` |
| `isChallengeInFuture(d)` | `d > today` |
| `nextRolloverUtc()` | the next 00:00 UTC instant; feeds every countdown |
| `isValidDateParam(s)` | strict `YYYY-MM-DD` that round-trips through `Date.UTC` |
| `dayNumber(d)` | days since `LAUNCH_DATE` (2026-11-26) plus one, for "CodeAkhada #42" |

No other module may construct or compare dates. This is a hard rule in `CLAUDE.md` because a second implementation is how off-by-one days happen.

## What unlocks when

| Data | Visible while open | Visible after close | Mechanism |
|---|---|---|---|
| Challenge title and questions (no answers) | yes, if published | yes | RLS on `challenges`, `challenge_questions`, `questions`: `status='published' and date <= today_utc()` |
| Participation counts | yes | yes | `challenge_participation` view |
| Own answers (drafts) | yes | yes | RLS on `submission_answers` own rows, score columns not granted |
| Scores, correct options, explanations, AI feedback | no | yes, own only | `my_results` view: `user_id = auth.uid() and date < today_utc()` |
| Leaderboard with ranks | no | yes, everyone | `leaderboard_daily` view: `submitted_at is not null and date < today_utc()` |

Because the gate is inside the view definitions, a client that bypassed Next.js and called PostgREST directly with a user JWT would still get nothing for an open day.

## Countdowns

`components/ui/countdown.tsx` renders `--:--:--` on the server and ticks on the client with `useSyncExternalStore`, so there is no hydration mismatch. When it reaches zero it calls `onElapsed`, which the runner and the results waiting screens use to `router.refresh()`. The server then evaluates `todayUtc()` again and renders the new state.

## Future-dated requests

`/leaderboard/2099-01-01` calls `notFound()`. Admins can compose future days because the admin queries use the service role, but RLS keeps those days invisible to players until their date.

## Ranking

`rank()` over `(total_score desc, time_taken_ms asc nulls last, submitted_at asc)` per day. Ties on score are broken by time taken; a full tie shares a rank (SQL `rank()`, so the next rank is skipped).

## Unsubmitted attempts at close

Today: excluded from the leaderboard and from `my_results` (both require `submitted_at`). The product rule in PLAN.md is "auto-submit what was saved". Implementing it as a lazy step (first read of a closed day finalises stragglers) keeps the no-cron property. Tracked as a ticket.

## Clock skew

Only the server's clock matters for correctness; the client clock only drives the displayed countdown. A device whose clock is minutes off sees a wrong countdown but cannot submit after the server-side close, because `submitChallenge` looks up the submission for `todayUtc()` on the server.
