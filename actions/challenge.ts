"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { adminClient } from "@/lib/server/admin-client";
import { gradeAiAnswers } from "@/lib/server/grader";
import { todayUtc } from "@/lib/challenge/date";
import { gradeCodeOutput, gradeMcq } from "@/lib/challenge/scoring";
import { isAiGraded } from "@/lib/challenge/types";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const MAX_ANSWER_CHARS = 6000;

const answerSchema = z.string().max(MAX_ANSWER_CHARS, "Answer is too long.");
const draftSchema = z.object({
  questionId: z.string().uuid(),
  answer: answerSchema,
});
const submitSchema = z.object({
  answers: z.record(z.string().uuid(), answerSchema),
});

/** Creates today's attempt. Safe to call twice: the unique index makes the second a no-op. */
export async function startChallenge(): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please sign in first." };

  const date = todayUtc();
  const db = adminClient();
  const { data: challenge } = await db
    .from("challenges")
    .select("challenge_date")
    .eq("challenge_date", date)
    .eq("status", "published")
    .maybeSingle();
  if (!challenge) return { ok: false, error: "There is no challenge published for today yet." };

  const { error } = await db
    .from("submissions")
    .upsert(
      { user_id: session.user.id, challenge_date: date },
      { onConflict: "user_id,challenge_date", ignoreDuplicates: true },
    );
  if (error) {
    console.error("startChallenge", error);
    return { ok: false, error: "Could not start the challenge." };
  }
  revalidatePath("/play");
  return { ok: true, data: undefined };
}

/** Form-friendly wrapper: forms expect an action that returns void. */
export async function startChallengeForm(): Promise<void> {
  const res = await startChallenge();
  if (!res.ok) console.error("startChallengeForm", res.error);
}

/** Autosaves one answer while the attempt is open. Ignored after submission. */
export async function saveDraftAnswer(input: { questionId: string; answer: string }): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please sign in first." };
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid answer." };

  const date = todayUtc();
  const db = adminClient();
  const { data: sub } = await db
    .from("submissions")
    .select("id, submitted_at")
    .eq("user_id", session.user.id)
    .eq("challenge_date", date)
    .maybeSingle();
  if (!sub) return { ok: false, error: "Start the challenge first." };
  if (sub.submitted_at) return { ok: false, error: "Already submitted." };

  const { data: belongs } = await db
    .from("challenge_questions")
    .select("question_id")
    .eq("challenge_date", date)
    .eq("question_id", parsed.data.questionId)
    .maybeSingle();
  if (!belongs) return { ok: false, error: "That question is not part of today's challenge." };

  const { error } = await db
    .from("submission_answers")
    .upsert(
      { submission_id: sub.id, question_id: parsed.data.questionId, answer: parsed.data.answer },
      { onConflict: "submission_id,question_id" },
    );
  if (error) {
    console.error("saveDraftAnswer", error);
    return { ok: false, error: "Could not save your answer." };
  }
  return { ok: true, data: undefined };
}

/**
 * Locks the attempt, grades MCQ and code-output questions immediately, and queues
 * AI grading for subjective/design questions. The response carries no scores.
 */
export async function submitChallenge(input: { answers: Record<string, string> }): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please sign in first." };
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid submission." };

  const date = todayUtc();
  const db = adminClient();

  const { data: sub } = await db
    .from("submissions")
    .select("id, started_at, submitted_at")
    .eq("user_id", session.user.id)
    .eq("challenge_date", date)
    .maybeSingle();
  if (!sub) return { ok: false, error: "Start the challenge first." };
  if (sub.submitted_at) return { ok: false, error: "You have already submitted today." };

  const { data: rows, error: qErr } = await db
    .from("challenge_questions")
    .select("question_id, points, question:questions(type, key:question_answers(correct_option, accepted_outputs, case_sensitive))")
    .eq("challenge_date", date);
  if (qErr || !rows?.length) {
    console.error("submitChallenge load", qErr);
    return { ok: false, error: "Could not load today's challenge." };
  }

  const now = new Date();
  const timeTakenMs = Math.max(0, now.getTime() - new Date(sub.started_at).getTime());

  let autoScore = 0;
  let hasAi = false;
  const answerRows: {
    submission_id: string;
    question_id: string;
    answer: string | null;
    score: number | null;
    graded_at: string | null;
  }[] = [];

  for (const row of rows) {
    const q = Array.isArray(row.question) ? row.question[0] : row.question;
    const key = q ? (Array.isArray(q.key) ? q.key[0] : q.key) : null;
    const type = q?.type;
    if (!type) continue;
    const answer = parsed.data.answers[row.question_id]?.trim() || null;

    if (isAiGraded(type)) {
      hasAi = true;
      answerRows.push({ submission_id: sub.id, question_id: row.question_id, answer, score: null, graded_at: null });
      continue;
    }

    const score =
      type === "mcq"
        ? gradeMcq(answer, key?.correct_option ?? null, row.points)
        : gradeCodeOutput(answer, key?.accepted_outputs ?? null, key?.case_sensitive ?? false, row.points);
    autoScore += score;
    answerRows.push({ submission_id: sub.id, question_id: row.question_id, answer, score, graded_at: now.toISOString() });
  }

  // Lock first. The filter on submitted_at makes a concurrent double submit a no-op.
  const { data: locked, error: lockErr } = await db
    .from("submissions")
    .update({
      submitted_at: now.toISOString(),
      time_taken_ms: timeTakenMs,
      auto_score: autoScore,
      grading_status: hasAi ? "pending" : "graded",
    })
    .eq("id", sub.id)
    .is("submitted_at", null)
    .select("id");
  if (lockErr || !locked?.length) {
    console.error("submitChallenge lock", lockErr);
    return { ok: false, error: "Submission already recorded." };
  }

  const { error: aErr } = await db
    .from("submission_answers")
    .upsert(answerRows, { onConflict: "submission_id,question_id" });
  if (aErr) console.error("submitChallenge answers", aErr);

  if (hasAi) {
    const submissionId = sub.id;
    after(async () => {
      try {
        await gradeAiAnswers(submissionId);
      } catch (err) {
        console.error("AI grading failed", err);
      }
    });
  }

  revalidatePath("/play");
  return { ok: true, data: undefined };
}
