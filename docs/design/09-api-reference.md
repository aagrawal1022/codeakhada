# 09 · API reference

CodeAkhada has no public REST API. Its "API" is the set of Server Actions (called by the UI over POST to the current route) and one route handler. Every action returns `ActionResult<T>`:

```ts
type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
```

`error` is a user-safe sentence. The real cause is logged server-side.

## Auth (`actions/auth.ts`)

| Action | Auth | Input | Does | Returns / redirects | Errors |
|---|---|---|---|---|---|
| `signInAsGuest(formData)` | none | `next` (hidden field) | `auth.signInAnonymously()`; trigger creates profile | `redirect(next)` | `/login?error=guest` |
| `signInWithGoogle(formData)` | none | `next` | `auth.signInWithOAuth(google)` with `redirectTo=/auth/callback?next=` | `redirect(providerUrl)` | `/login?error=google` |
| `linkGoogleAccount()` | user (guest) | none | `auth.linkIdentity(google)` | `redirect(providerUrl)` → `/settings?linked=1` | `/settings?error=link` |
| `signOut()` | any | none | `auth.signOut()` | `redirect('/')` | none |

`next` must start with `/` and not `//`, else it falls back to `/play`.

## Route handler

| Route | Input | Does | Redirects |
|---|---|---|---|
| `GET /auth/callback` | `code`, `next` query | `auth.exchangeCodeForSession(code)` sets cookies | `next` on success, `/login?error=callback` otherwise |

## Challenge (`actions/challenge.ts`)

| Action | Auth | Input (zod) | Side effects | Returns | Errors |
|---|---|---|---|---|---|
| `startChallenge()` | user | none | upsert `submissions(user_id, today)` ignoring duplicates; revalidate `/play` | `{ok:true}` | "Please sign in first.", "There is no challenge published for today yet.", "Could not start the challenge." |
| `startChallengeForm()` | user | none | same, form-friendly `void` wrapper | void | logged only |
| `saveDraftAnswer({questionId, answer})` | user | uuid; string ≤ 6000 | upsert `submission_answers` for an open submission; question must belong to today | `{ok:true}` | "Start the challenge first.", "Already submitted.", "That question is not part of today's challenge.", "Could not save your answer.", "Answer is too long." |
| `submitChallenge({answers})` | user | record<uuid, string ≤ 6000> | grade mcq and code_output; lock submission (`submitted_at`, `time_taken_ms`, `auto_score`, `grading_status`); upsert final answers; `after()` AI grading; revalidate `/play` | `{ok:true}` (never scores) | "Start the challenge first.", "You have already submitted today.", "Could not load today's challenge.", "Submission already recorded." (lost a concurrent race), "Invalid submission." |

## Concepts (`actions/concepts.ts`)

| Action | Auth | Input (zod) | Side effects | Returns | Errors |
|---|---|---|---|---|---|
| `setDoubtExplored({concept, doubt, explored})` | user (guests included) | kebab-case slugs; boolean; the pair must exist in the content graph | upsert or delete one `doubt_progress` row; revalidate `/u/<handle>` | `{ok:true}` | "Sign in to keep your progress.", "Invalid doubt.", "Unknown doubt.", "Could not save your progress." |

## Learner doubts (`actions/doubts.ts`)

| Action | Auth | Input (zod) | Side effects | Returns | Errors |
|---|---|---|---|---|---|
| `submitDoubt({concept, section, question})` | user (guests included) | slugs; question 10–500 chars; section must exist on the concept | insert `doubt_submissions`; refuses the sixth submission within an hour per user | `{ok:true, data: MyDoubt}` | "Sign in to ask a doubt.", length messages, "Unknown section.", "You have asked a lot in the last hour. Try again later.", "Could not save your doubt." |
| `draftDoubt({id})` | admin | uuid | calls Claude (`DRAFTER_MODEL`, structured output) with the article, existing doubts and allowed links; stores the draft in `answer` while status is `submitted`; never changes status | `{ok:true, data: {answer, related[], suggestedQuestion}}` | "Admins only.", "Not found.", "ANTHROPIC_API_KEY is not set; cannot draft.", drafter refusal or parse errors |
| `answerDoubt({id, answer})` | admin | uuid; 10–6000 chars | status `answered`, `answered_at`; revalidate `/admin/doubts` | `{ok:true}` | "Admins only.", length message |
| `setDoubtStatus({id, status})` | admin | `submitted` / `merged` / `dismissed` | updates status; revalidate `/admin/doubts` | `{ok:true}` | "Admins only.", "Invalid status." |
| `mergeDoubtFile({id, question, slug?, related[], body})` | admin | question 10–200; related in the link grammar and in the allowed set; body 10–6000 | none (pure): builds the MDX file text with `anchors: [section]`, validates it with the content schema, reports a slug clash | `{ok:true, data: {path, text, problems[]}}` | "Admins only.", "Not found.", "Concept no longer exists." |

## Admin: questions (`actions/admin/questions.ts`)

| Action | Auth | Input | Side effects | Returns |
|---|---|---|---|---|
| `saveQuestion(prev, formData)` | admin | form fields: `id?`, `type`, `topic`, `difficulty`, `default_points`, `status`, `prompt`, `code?`, `language?`, `explanation`, mcq `opt_A..E` + `correct_option`, code_output `accepted_outputs` (blocks separated by a `===` line) + `case_sensitive`, ai `rubric` + `model_answer` | insert or update `questions`; upsert `question_answers`; revalidate | `redirect('/admin/questions?saved=<id>')` or `{ error }` for `useActionState` |
| `archiveQuestion(formData)` | admin | `id` | `status = archived` | void |
| `setQuestionStatus(id, status)` | admin | uuid, enum | update status | `ActionResult` |

Validation errors come back as `"<field>: <message>"`, plus type-specific checks ("MCQ needs at least two options.", "Pick which option is correct.", "Code output needs at least one accepted output.", "Subjective and design questions need a rubric for the grader.", "Add an explanation before marking a question ready.").

## Admin: challenges (`actions/admin/challenges.ts`)

| Action | Auth | Input | Guards | Side effects |
|---|---|---|---|---|
| `composeChallenge({date, questionIds})` | admin | valid date; ≤ 10 uuids, unique | day not closed-and-published; ids exist, none archived | ensure `challenges` row (draft); replace `challenge_questions` with positions 1..n and `points = default_points`; revalidate admin, `/play`, `/` |
| `autoComposeChallenge({date})` | admin | valid date | enough ready, unused questions for 3 mcq + 1 code_output + 1 subjective/design | calls `composeChallenge`; returns `{picked}` |
| `publishChallenge({date, title?})` | admin | valid date; title ≤ 80 | `date >= today`; exactly 5 questions | `status = published`, `published_at`, title |
| `unpublishChallenge({date})` | admin | valid date | zero submissions for the day | `status = draft`, `published_at = null` |

## Server-only data functions (not callable from the client)

| Function | File | Used by |
|---|---|---|
| `getPublishedChallenge(date)` | `lib/server/challenge.ts` | `/play`, `/` |
| `getSubmission(userId, date)` | `lib/server/challenge.ts` | `/play` |
| `getParticipation(date)` | `lib/server/challenge.ts` | `/play`, `/` |
| `gradeAiAnswers(submissionId)` | `lib/server/grader.ts` | `submitChallenge` via `after()`; future retry action |
| `getLeaderboard(date)`, `getUserRank(date, userId)`, `getProfileSummary(handle)` | `lib/server/leaderboard.ts` | `/leaderboard/[date]`, `/u/[handle]` |
| `listQuestions`, `getQuestionWithKey`, `getUpcomingDays`, `getComposerData`, `getGradingFailures`, `countReadyByType` | `lib/server/admin-queries.ts` | admin pages |
| `getPracticeForConcept(slug)`, `getPracticeDayCounts()` | `lib/server/practice.ts` (`"use cache"`, hourly) | `/concepts`, `/concepts/[slug]` |
| `getExploredForConcept(userId, slug)`, `getCoverage(userId)` | `lib/server/progress.ts` | `/concepts/[slug]` (server island), `/u/[handle]` |
| `listDoubtSubmissions()`, `getMyDoubtSubmissions(userId, slug)`, `countOpenDoubts()` | `lib/server/doubt-queries.ts` | `/admin/doubts`, `/concepts/[slug]` (server island), `/admin` |
| `draftDoubtAnswer({conceptSlug, sectionId, question})` | `lib/server/doubt-drafter.ts` | `draftDoubt` |

## Pages and what they require

| Route | Auth | Data | Not found / redirect |
|---|---|---|---|
| `/` | optional | today's published challenge, participation, session | — |
| `/login` | none | `next`, `error` search params | proxy redirects signed-in users away |
| `/play` | user | challenge, submission, participation | proxy and page redirect to `/login?next=/play` |
| `/leaderboard` | none | — | redirects to `/leaderboard/<yesterday>` |
| `/leaderboard/[date]` | optional | `leaderboard_daily` for closed days | 404 for invalid or future dates |
| `/u/[handle]` | none | profile + closed-day history | 404 for bad or unknown handle |
| `/admin/**` | admin | see [06](06-admin.md) | non-admins → `/` |

## Planned, not yet present

`/results/[date]`, `/settings`, `retryFailedGrades`, `updateHandle`, `deleteAccount`, `/api/og`. Each has a GitHub issue; this table is updated when they land.
