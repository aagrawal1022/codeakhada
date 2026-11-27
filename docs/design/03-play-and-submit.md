# 03 · Play and submit

The `/play` route and the three Server Actions behind it: `startChallenge`, `saveDraftAnswer`, `submitChallenge` (all in `actions/challenge.ts`).

## States of `/play`

```mermaid
stateDiagram-v2
  [*] --> NoChallenge: no published challenge for todayUtc()
  [*] --> Intro: challenge published, no submission row
  Intro --> InProgress: startChallenge() inserts submission
  InProgress --> InProgress: saveDraftAnswer() per change
  InProgress --> Locked: submitChallenge() sets submitted_at
  Locked --> [*]
  NoChallenge --> [*]
```

The server decides the state on every load by reading two things with the service role: `getPublishedChallenge(today)` and `getSubmission(userId, today)`.

| State | What the user sees |
|---|---|
| NoChallenge | "No challenge yet today", link to yesterday's leaderboard |
| Intro | Title, list of question types and points, "Closes in" countdown, Start button |
| InProgress | The runner: question cards, answer input, progress dots, autosave status, countdown |
| Locked | "Answers locked in", time taken, countdown to results, submitted count |

## What the client receives

`PlayerQuestion` (`lib/challenge/types.ts`) deliberately has no answer fields. The question body is rendered on the server (`QuestionCard`, with Shiki highlighting) and passed to the client runner as React nodes, so the client bundle contains neither the answer key nor a highlighter.

## Start

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (form)
  participant A as startChallenge
  participant D as Postgres (service role)
  B->>A: POST
  A->>A: getSession() else error
  A->>D: select challenges where date=today and status=published
  D-->>A: row or none → "There is no challenge published for today yet."
  A->>D: upsert submissions(user_id, challenge_date) ignoreDuplicates
  Note over D: unique(user_id, challenge_date) makes a second Start a no-op
  A->>A: revalidatePath('/play')
  A-->>B: {ok:true} → page re-renders as InProgress
```

`started_at` defaults to `now()` at insert. The timer is server-side; nothing the client sends affects it.

## Autosave

The runner debounces each answer by 800 ms (`AUTOSAVE_MS`) and calls `saveDraftAnswer({ questionId, answer })`.

Checks, in order:

1. Session present.
2. zod: `questionId` is a UUID, `answer` ≤ 6,000 chars.
3. A submission exists for today and `submitted_at` is null, else "Already submitted."
4. The question belongs to today's challenge (`challenge_questions` lookup), else rejected. This blocks writing answers for other days or arbitrary question ids.
5. `upsert submission_answers (submission_id, question_id, answer)` on the primary key.

Drafts are plain text; MCQ stores the option key (`"B"`). Failures only flip the small "Not saved" indicator; the user keeps typing. On reload, `getSubmission` returns the saved map and the runner hydrates from it.

## Submit

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (runner)
  participant A as submitChallenge
  participant D as Postgres (service role)
  participant G as gradeAiAnswers (after)

  B->>A: {answers: {questionId: text}}
  A->>A: getSession(), zod validate
  A->>D: select submission (id, started_at, submitted_at)
  D-->>A: must exist and be open
  A->>D: select challenge_questions + questions.type + question_answers key for today
  A->>A: grade mcq / code_output in memory → autoScore, per-question scores
  A->>D: update submissions set submitted_at, time_taken_ms, auto_score, grading_status where id=? and submitted_at is null
  D-->>A: 0 rows → "Submission already recorded." (concurrent double submit)
  A->>D: upsert submission_answers (final answers + scores; AI ones with score null)
  A->>A: revalidatePath('/play')
  A-->>B: {ok:true} (no scores)
  A->>G: after(): gradeAiAnswers(submissionId)
  G->>D: write ai scores, feedback, ai_score, grading_status
```

Details worth knowing:

- **The client's payload is authoritative at submit**, not the drafts. This avoids losing the last debounced keystrokes. Answers are upserted again with the final values.
- **Time taken** = `now - started_at`, computed on the server in milliseconds.
- **Lock guard**: the `UPDATE … WHERE submitted_at IS NULL` is the single source of truth for "one attempt". If two tabs submit at once, exactly one wins; the other gets an error and the page refresh shows the locked state.
- **grading_status** is `graded` when the day has no AI-graded question, otherwise `pending` until the grader finishes (`graded`) or fails (`failed`).
- **Nothing in the response reveals correctness.** The locked screen shows only time taken and the countdown.
- After `router.refresh()` the server re-renders `/play` and shows the Locked state.

## Edge cases

| Case | Handling |
|---|---|
| User starts but never submits | Stays InProgress until the day ends. At close they are excluded from the leaderboard (it requires `submitted_at`). Auto-submitting drafts at close is a tracked ticket. |
| Day rolls over while the runner is open | The countdown's `onElapsed` calls `router.refresh()`; the server now sees a new `today`, so the user lands on Intro/NoChallenge for the new day. Their old attempt stays unsubmitted. |
| Question edited by an admin mid-day | Players see the new text on next load; scores use the answer key at submit time. Admin UI warns when editing a used question. |
| Answer longer than 6,000 chars | Rejected by zod at save and at submit. The textarea shows a counter. |
| Blank answers | Allowed; scored 0. The confirm dialog states how many are blank. |

## Concepts behind the day (after submit)

Once a player has submitted, the locked screen lists "the concepts behind today's questions": for each question with a `concept_slug`, `PracticeBacklink` renders "This tests Sharding → Why did Notion pick 480…" with links into the Learn section. It is shown only in the submitted state, never during the attempt, because naming the doubt a question tests is a hint. The results page (#9) will render the same component under each explanation.
