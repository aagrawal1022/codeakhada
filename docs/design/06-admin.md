# 06 · Admin

Everything under `/admin` is gated by `app/admin/layout.tsx`, which awaits `requireAdmin("/admin")` inside a Suspense boundary. Non-admins are redirected to `/`, so the area is not discoverable. Every admin Server Action re-checks `getAdminSession()` itself.

## Question lifecycle

```mermaid
stateDiagram-v2
  [*] --> draft: created (form or seed)
  draft --> ready: explanation present, key complete
  ready --> draft
  ready --> archived
  draft --> archived
  archived --> draft
  note right of ready: only ready AND never-used questions appear in the composer pool
```

`saveQuestion` (`actions/admin/questions.ts`) validates by type:

| Type | Required in the key |
|---|---|
| mcq | at least two options, `correct_option` among them |
| code_output | at least one `accepted_outputs` entry, optional `case_sensitive` |
| subjective, design | `rubric` (for the grader); `model_answer` recommended |
| all | `explanation` before status can be `ready` |

Questions and their key are stored in two tables and upserted together. `source_ref` is set only by the seed script and makes re-imports idempotent.

"Used" means the question appears in any `challenge_questions` row. The list shows the dates; the edit page warns that edits change what players saw on those days. Used questions cannot be archived from the list.

## Composing a day (`/admin/challenges/[date]`)

```mermaid
sequenceDiagram
  autonumber
  participant U as Admin (ChallengeComposer, client)
  participant C as composeChallenge
  participant D as Postgres (service role)
  U->>C: {date, questionIds[] in order}
  C->>C: getAdminSession, zod, no duplicates
  C->>D: challenges where date → refuse if published and date < today (closed)
  C->>D: questions in ids → refuse unknown or archived
  C->>D: upsert challenges(date) ignoreDuplicates (stays draft)
  C->>D: delete challenge_questions where date
  C->>D: insert rows (position = index+1, points = default_points)
  C->>C: revalidate /admin, /admin/challenges/date, /play, /
```

`autoComposeChallenge` fills the day from the pool following `DAILY_RECIPE` (3 mcq, 1 code_output, 1 subjective or design), choosing randomly among ready, never-used questions, then calls `composeChallenge`. It refuses to publish a partial set and reports how many slots it could fill.

## Publishing

`publishChallenge({ date, title? })`:

1. Admin check, date valid, `date >= today` (a past day cannot be published).
2. Exactly `QUESTIONS_PER_DAY` (5) rows in `challenge_questions`.
3. `status = published`, `published_at = now()`, optional title.

Publishing today makes the set visible immediately to players (RLS condition `date <= today_utc()`). Publishing a future day stages it; it becomes visible at its 00:00 UTC without any further action.

`unpublishChallenge` returns a day to draft only if no `submissions` exist for it. Once anyone has started, the day is immutable from the UI.

## Preview

`/admin/challenges/[date]/preview` renders each question through the same `QuestionCard` players see, followed by the answer key, rubric and explanation. It is the place to proofread before publishing.

## Dashboard (`/admin`)

- The next ten days plus yesterday, with status (`missing`, `draft`, `published`), question count and submissions.
- Ready and unused question counts per type, red when below three.
- Count of submissions with `grading_status = failed`.

## Seeding vs admin

The seed script (`scripts/seed.ts`) is the bulk path: it reads gitignored `supabase/seed/*.local.json`, upserts questions by `source_ref`, and can compose days (`refs` in order) and optionally publish them (`"publish": true`, only when five refs resolve). It never touches a day that is already published. The admin UI is the day-to-day path for edits and single additions.

## Becoming an admin

Once per owner, in the Supabase SQL editor:

```sql
update public.profiles set is_admin = true where handle = '<your-handle>';
```

No UI or action can do this, by design.

## Learner doubts queue (`/admin/doubts`)

Learners ask doubts under any section of a published concept (see [10](10-concepts.md) §9). The queue lists every submission, open ones first: concept → section, the question, the asker's handle, when. Each row expands to:

1. **Draft with Claude** (`draftDoubt`): sends the whole article, the existing doubts with their answers, the allowed related links and the learner's question (marked untrusted) to the drafter model with structured output. The draft lands in the textarea and is stored on the row so a reload keeps it, but the status does not change and the asker cannot see it.
2. **Answer** (`answerDoubt`): stores the edited text, sets `answered`. The asker sees it under the section on their next visit.
3. **Merge into content** (`mergeDoubtFile`): produces the doubt file for `content/concepts/<concept>/doubts/<slug>.mdx` from the question, the section as its anchor, the chosen related links and the answer, validated with the same schema the build uses, with a Copy button. The owner creates the file, runs `npm run concepts:check`, opens a pull request, then presses **Mark merged**. Nothing in the admin writes to the repo.
4. **Dismiss** / **Reopen** (`setDoubtStatus`).

The dashboard shows how many doubts are waiting.
