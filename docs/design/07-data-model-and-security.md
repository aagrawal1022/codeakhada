# 07 · Data model and security

Source of truth: `supabase/migrations/`. Types: `lib/supabase/database.types.ts` (generated, never hand-edited).

## Entity relationships

```mermaid
erDiagram
  profiles ||--o{ submissions : "user_id"
  challenges ||--o{ challenge_questions : "challenge_date"
  questions ||--o{ challenge_questions : "question_id"
  questions ||--|| question_answers : "question_id"
  challenges ||--o{ submissions : "challenge_date"
  submissions ||--o{ submission_answers : "submission_id"
  questions ||--o{ submission_answers : "question_id"

  profiles { uuid id PK; text handle UK; bool is_guest; bool is_admin }
  questions { uuid id PK; question_type type; text topic; smallint difficulty; text prompt; text code; text language; jsonb options; smallint default_points; question_status status; text source_ref UK }
  question_answers { uuid question_id PK; text correct_option; text[] accepted_outputs; bool case_sensitive; text rubric; text model_answer; text explanation }
  challenges { date challenge_date PK; text title; challenge_status status; timestamptz published_at }
  challenge_questions { date challenge_date PK; uuid question_id PK; smallint position; smallint points }
  submissions { uuid id PK; uuid user_id; date challenge_date; timestamptz started_at; timestamptz submitted_at; int time_taken_ms; int auto_score; int ai_score; int total_score; grading_status grading_status }
  submission_answers { uuid submission_id PK; uuid question_id PK; text answer; smallint score; jsonb ai_feedback; timestamptz graded_at }
```

Invariants enforced in the database, not in code:

- `submissions (user_id, challenge_date)` unique: one attempt per day.
- `challenge_questions (challenge_date, position)` unique and `(challenge_date, question_id)` primary: no duplicate slots.
- `questions_mcq_has_options`: `type = 'mcq'` iff `options` is not null.
- `total_score` is a generated column; it cannot drift from its parts.
- `profiles.handle` matches `^[a-z0-9][a-z0-9-]{2,23}$`.

### Learner doubts (migration 0006)

`doubt_submissions (id, user_id, concept_slug, section_id, question, status, answer, answered_at, created_at)` with `status` in `submitted | answered | merged | dismissed`. `answer` may hold an unapproved AI draft while status is `submitted`; the asker's query (`getMyDoubtSubmissions`) returns `answer` only for `answered` and `merged`, so a draft never leaks. Accepted doubts become files in `content/concepts`; the row is then marked `merged` and stays as the record of who asked. `user_id` is set for guests too and nulled only if the profile is deleted.

### Learner progress (migration 0005)

`doubt_progress (user_id, concept_slug, doubt_slug, explored_at)`, primary key on the three. One row means the learner explored that doubt. Guests have a real `auth.users` id, so their rows persist and survive linking Google (same id). Rows whose doubt no longer exists in the repo are ignored when counting. Deleting a profile cascades.

### Questions and the Learn section (migration 0004)

`questions.concept_slug` and `questions.doubt_slug` (both nullable text, kebab-case checked, `doubt_slug` requires `concept_slug`, partial index on the pair) tie a question to a page under `content/concepts`. The database does not know the content graph, so the admin action and the seed script validate the slugs against it before writing; a slug that later disappears from the repo simply renders no link. The columns are not secret: `getPublishedChallenge` selects them, but the player UI shows them only after the player has submitted (see [03](03-play-and-submit.md)), and the Learn pages list a question's prompt only for closed, published days (`lib/server/practice.ts`). The answer key is never involved.

## Views

| View | Purpose | Gate |
|---|---|---|
| `leaderboard_daily` | rank per closed day, with handle, display name, score, time | `submitted_at is not null and challenge_date < today_utc()` |
| `my_results` | the caller's graded answers joined with the answer key and explanations | `user_id = auth.uid() and submitted_at is not null and challenge_date < today_utc()` |
| `challenge_participation` | started and submitted counts per published day | `status = 'published'` |

All three are `security_invoker = false` (definer) on purpose: they must read tables the caller cannot, and their `WHERE` clause is the authorisation.

## RLS matrix

Grants are revoked wholesale for `anon` and `authenticated`, then re-granted narrowly (`0002_rls.sql`).

| Table | anon | authenticated | Policy |
|---|---|---|---|
| profiles | select | select; update(handle, display_name, avatar_url) own row | public handles; own cosmetic columns only |
| challenges | select | select | `status='published' and date <= today_utc()` |
| challenge_questions | select | select | parent challenge visible |
| questions | select | select | linked to a visible challenge |
| question_answers | none | none | no policy, no grant |
| submissions | none | select(id, user_id, challenge_date, started_at, submitted_at, time_taken_ms, grading_status) own | score columns not granted |
| submission_answers | none | select(submission_id, question_id, answer, updated_at) own | score and ai_feedback not granted |
| leaderboard_daily | select | select | view gate |
| challenge_participation | select | select | view gate |
| my_results | none | select | view gate |
| doubt_submissions | none | select own; insert(user_id, concept_slug, section_id, question) own | `user_id = auth.uid()`; the app inserts via `submitDoubt` (rate limited) and answers via admin actions with the service role |
| doubt_progress | none | select, insert, delete own rows | `user_id = auth.uid()`; written via `setDoubtExplored` with the service role after a session check, the grants are defence in depth |

Writes: no client role has `insert`, `update` or `delete` on any table except the profile columns above. Every write goes through a Server Action using the service role after verifying the session.

## Why `is_admin` cannot be self-granted

`authenticated` has `UPDATE` only on three named columns of `profiles`. A direct PostgREST `PATCH { is_admin: true }` fails at the grant level before RLS is even evaluated.

## The answer-secrecy chain

1. `question_answers` has no client grant.
2. `getPublishedChallenge` selects only non-key columns and maps to `PlayerQuestion`, a type without key fields.
3. `submitChallenge` returns `{ ok: true }` with no scores.
4. `submissions.auto_score/ai_score/total_score` and `submission_answers.score/ai_feedback` are excluded from client grants.
5. The only paths to scores are `my_results` and `leaderboard_daily`, both gated on `date < today_utc()`.

Breaking secrecy would require changing a migration, which is reviewed.

## Keys and secrets

| Secret | Where it lives | Who reads it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser bundle, Vercel env | everyone; safe by design (RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` (`sb_secret_…`) | Vercel env (sensitive), `.env.local` | `lib/server/*` only, guarded by `import "server-only"` |
| `ANTHROPIC_API_KEY` | Vercel env, `.env.local` | `lib/server/grader.ts` |
| `SUPABASE_DB_PASSWORD` | `.env.local` only | `supabase link` |

`.env*` and `supabase/seed/*.local.json` are gitignored. The repo is public, so no question text, rubric or explanation may be committed either.

## Personal data

Profiles store Google display name and avatar URL when available, nothing else. Deleting an `auth.users` row cascades to profile, submissions and answers. A self-service "delete account" action is a tracked ticket.
