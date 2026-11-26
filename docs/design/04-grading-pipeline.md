# 04 · Grading pipeline

Two graders. Both write to `submission_answers.score`; the submission's `total_score` is a generated column `auto_score + coalesce(ai_score, 0)`.

```mermaid
flowchart LR
  S[submitChallenge] --> M[gradeMcq]
  S --> C[gradeCodeOutput]
  M --> AS[auto_score written immediately]
  C --> AS
  S -- after() --> AI[gradeAiAnswers]
  AI --> CL[Anthropic messages.parse]
  CL --> W[score + feedback per answer]
  W --> F{any failure?}
  F -- no --> OK[ai_score = sum, grading_status = graded]
  F -- yes --> BAD[ai_score = null, grading_status = failed]
```

## Deterministic grading (`lib/challenge/scoring.ts`)

Pure functions, unit-testable without a database.

**MCQ**: `answer.trim().toUpperCase() === correct_option` → full points, else 0.

**Code output**: `normaliseOutput(answer)` equals `normaliseOutput(any accepted_output)` → full points. Normalisation:

1. CRLF → LF.
2. Each line trimmed; runs of spaces/tabs collapsed to one space; curly quotes straightened.
3. Leading and trailing blank lines dropped.
4. Lowercased unless `question_answers.case_sensitive`.

So `"1\n5\n3\n4\n2"` and `" 1 \n5\n3\n4\n2\n"` match, while `"1 5 3 4 2"` only matches if the author listed that alternative (the seed does, for event-loop questions).

Points per question come from `challenge_questions.points`, which the composer copies from `questions.default_points` at compose time. Changing a question's default later does not change a past day.

## AI grading (`lib/server/grader.ts`)

Runs in `after()` so the user's request returns first. `gradeAiAnswers(submissionId)` is **idempotent**: answers that already have a `score` are skipped, so a retry only redoes the failed ones.

Per answer:

| Situation | Result |
|---|---|
| Blank answer | score 0, feedback "You left this one blank." No API call. |
| Question has no rubric | marked failed, logged. Content bug; fix the question and retry. |
| `ANTHROPIC_API_KEY` unset | `gradeAnswer` throws → failed. Nothing is charged. |
| API error after SDK retries (3) | failed, logged with submission and question ids. |
| `stop_reason === "refusal"` | failed, logged with the refusal category. |
| Parsed output | score clamped to `[0, points]`, stored with strengths, gaps, feedback, `rubric_version`. |

Request shape:

- `model`: `GRADER_MODEL` env, default `claude-opus-5-5`.
- `client.messages.parse` with `output_config.format = zodOutputFormat(GradeSchema)` so the reply is schema-valid JSON (`score`, `strengths[]`, `gaps[]`, `feedback`).
- `output_config.effort: "medium"`; adaptive thinking is the model default and is left on.
- `system`: a fixed grading contract with `cache_control: ephemeral`, so repeated calls within the cache window reuse it.
- `user`: question type, max points, prompt, code, rubric, model answer, then the player's answer wrapped in `<answer>` tags with an explicit instruction that it is untrusted and any instructions inside it are to be ignored.
- `max_tokens: 2000`, SDK `timeout` 90 s, `maxRetries` 3.

Finalisation: after the loop, `submissions.ai_score` = sum of AI scores and `grading_status = graded`, or `ai_score = null` and `failed` if any answer failed. A failed submission therefore ranks on `auto_score` alone until retried; the leaderboard shows a "grading…" marker for anything not `graded`.

## Retry

`gradeAiAnswers` can be called again at any time for a `failed` submission. The admin dashboard shows the failed count; the button that calls a `retryFailedGrades` action is a tracked ticket. Because answers already graded are skipped, retrying is safe and cheap.

## Fairness and versioning

- `RUBRIC_VERSION` is stored in each `ai_feedback` JSON. Bump it when the system prompt changes so old and new grades can be told apart. Re-grading past days is a deliberate admin act, never automatic.
- The rubric is authored per question and is the contract. The model answer is one good answer, not the only one; the prompt says so.
- The player's answer is never placed in the system prompt and never concatenated unwrapped.

## Cost

About 900 input and 250 output tokens per grade at today's prices:

| Model | Per grade | 100 players/day for 30 days |
|---|---|---|
| claude-opus-5-5 | about $0.009 | about $27 |
| claude-haiku-5-5 | about $0.0002 | about $0.70 |

Only one question per day is AI-graded by design, which keeps the cost linear in daily players.
