import "server-only";

import { adminClient } from "./admin-client";
import type { McqOption, PlayerChallenge, PlayerQuestion, SubmissionState } from "@/lib/challenge/types";

function one<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

/** The published challenge for a date, as the player may see it: no answer data. */
export async function getPublishedChallenge(date: string): Promise<PlayerChallenge | null> {
  const db = adminClient();
  const { data: challenge } = await db
    .from("challenges")
    .select("challenge_date, title, status")
    .eq("challenge_date", date)
    .eq("status", "published")
    .maybeSingle();
  if (!challenge) return null;

  const { data: rows, error } = await db
    .from("challenge_questions")
    .select("position, points, question:questions(id, type, topic, difficulty, prompt, code, language, options, concept_slug, doubt_slug)")
    .eq("challenge_date", date)
    .order("position", { ascending: true });
  if (error) throw error;

  const questions: PlayerQuestion[] = [];
  for (const row of rows ?? []) {
    const q = one(row.question);
    if (!q) continue;
    questions.push({
      id: q.id,
      type: q.type,
      position: row.position,
      points: row.points,
      topic: q.topic,
      difficulty: q.difficulty,
      prompt: q.prompt,
      code: q.code,
      language: q.language,
      options: (q.options as McqOption[] | null) ?? null,
      conceptSlug: q.concept_slug,
      doubtSlug: q.doubt_slug,
    });
  }

  return {
    date: challenge.challenge_date,
    title: challenge.title,
    questions,
    totalPoints: questions.reduce((sum, q) => sum + q.points, 0),
  };
}

/** The user's attempt for a date with whatever answers are saved. Never includes scores. */
export async function getSubmission(userId: string, date: string): Promise<SubmissionState | null> {
  const db = adminClient();
  const { data: sub } = await db
    .from("submissions")
    .select("id, started_at, submitted_at, time_taken_ms, grading_status")
    .eq("user_id", userId)
    .eq("challenge_date", date)
    .maybeSingle();
  if (!sub) return null;

  const { data: answers } = await db
    .from("submission_answers")
    .select("question_id, answer")
    .eq("submission_id", sub.id);

  const map: Record<string, string> = {};
  for (const a of answers ?? []) {
    if (a.answer !== null) map[a.question_id] = a.answer;
  }

  return {
    id: sub.id,
    startedAt: sub.started_at,
    submittedAt: sub.submitted_at,
    timeTakenMs: sub.time_taken_ms,
    gradingStatus: sub.grading_status,
    answers: map,
  };
}

export async function getParticipation(date: string): Promise<{ started: number; submitted: number }> {
  const db = adminClient();
  const { data } = await db
    .from("challenge_participation")
    .select("started_count, submitted_count")
    .eq("challenge_date", date)
    .maybeSingle();
  return { started: data?.started_count ?? 0, submitted: data?.submitted_count ?? 0 };
}
