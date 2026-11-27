import "server-only";

import { cacheLife } from "next/cache";
import { adminClient } from "./admin-client";
import { todayUtc } from "@/lib/challenge/date";
import type { QuestionType } from "@/lib/challenge/types";

export interface PracticeQuestion {
  questionId: string;
  /** Challenge day the question appeared on. Only closed days are ever returned. */
  date: string;
  position: number;
  type: QuestionType;
  topic: string;
  prompt: string;
  doubtSlug: string | null;
}

/**
 * Questions from closed, published days that practise a concept. Cached for an hour: a day
 * closes once at 00:00 UTC, so a question may appear here up to an hour after its day ends.
 * Never returns anything from an open or future day, and never the answer key.
 */
export async function getPracticeForConcept(conceptSlug: string): Promise<PracticeQuestion[]> {
  "use cache";
  cacheLife("hours");
  try {
    const { data, error } = await adminClient()
      .from("challenge_questions")
      .select(
        "challenge_date, position, challenge:challenges!inner(status), question:questions!inner(id, type, topic, prompt, concept_slug, doubt_slug)",
      )
      .eq("question.concept_slug", conceptSlug)
      .eq("challenge.status", "published")
      .lt("challenge_date", todayUtc())
      .order("challenge_date", { ascending: false });
    if (error) throw error;
    return (data ?? []).flatMap((row) => {
      const q = Array.isArray(row.question) ? row.question[0] : row.question;
      if (!q) return [];
      return [
        {
          questionId: q.id,
          date: row.challenge_date,
          position: row.position,
          type: q.type,
          topic: q.topic,
          prompt: q.prompt,
          doubtSlug: q.doubt_slug,
        },
      ];
    });
  } catch (err) {
    console.error("practice query failed", err);
    return [];
  }
}

/** Distinct closed days per concept slug, for "appeared on N days" on the index. */
export async function getPracticeDayCounts(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("hours");
  try {
    const { data, error } = await adminClient()
      .from("challenge_questions")
      .select("challenge_date, challenge:challenges!inner(status), question:questions!inner(concept_slug)")
      .eq("challenge.status", "published")
      .not("question.concept_slug", "is", null)
      .lt("challenge_date", todayUtc());
    if (error) throw error;
    const days = new Map<string, Set<string>>();
    for (const row of data ?? []) {
      const q = Array.isArray(row.question) ? row.question[0] : row.question;
      if (!q?.concept_slug) continue;
      if (!days.has(q.concept_slug)) days.set(q.concept_slug, new Set());
      days.get(q.concept_slug)!.add(row.challenge_date);
    }
    return Object.fromEntries([...days].map(([slug, set]) => [slug, set.size]));
  } catch (err) {
    console.error("practice count query failed", err);
    return {};
  }
}
