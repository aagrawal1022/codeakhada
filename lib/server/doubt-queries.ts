import "server-only";

import { adminClient } from "./admin-client";
import { getConcept } from "@/lib/concepts/content";
import type { Database } from "@/lib/supabase/database.types";

export type DoubtSubmissionRow = Database["public"]["Tables"]["doubt_submissions"]["Row"];
export type DoubtSubmissionStatus = Database["public"]["Enums"]["doubt_submission_status"];

export interface DoubtQueueItem extends DoubtSubmissionRow {
  handle: string | null;
  conceptTitle: string;
  sectionTitle: string;
}

/** Everything in the queue, open ones first, newest first within a status. */
export async function listDoubtSubmissions(): Promise<DoubtQueueItem[]> {
  const { data, error } = await adminClient()
    .from("doubt_submissions")
    .select("*, profile:profiles(handle)")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const rank: Record<DoubtSubmissionStatus, number> = { submitted: 0, answered: 1, merged: 2, dismissed: 3 };
  return (data ?? [])
    .map((row) => {
      const { profile, ...rest } = row;
      const concept = getConcept(rest.concept_slug);
      const p = Array.isArray(profile) ? profile[0] : profile;
      return {
        ...rest,
        handle: p?.handle ?? null,
        conceptTitle: concept?.title ?? rest.concept_slug,
        sectionTitle: concept?.sections.find((s) => s.id === rest.section_id)?.title ?? rest.section_id,
      };
    })
    .sort((a, b) => rank[a.status] - rank[b.status] || b.created_at.localeCompare(a.created_at));
}

export interface MyDoubt {
  id: string;
  sectionId: string;
  question: string;
  status: DoubtSubmissionStatus;
  /** Only present once the owner has answered (status answered or merged). */
  answer: string | null;
  createdAt: string;
}

/** The learner's own submissions on one concept, with answers only when released. */
export async function getMyDoubtSubmissions(userId: string, conceptSlug: string): Promise<MyDoubt[]> {
  const { data } = await adminClient()
    .from("doubt_submissions")
    .select("id, section_id, question, status, answer, created_at")
    .eq("user_id", userId)
    .eq("concept_slug", conceptSlug)
    .order("created_at", { ascending: true });
  return (data ?? []).map((r) => ({
    id: r.id,
    sectionId: r.section_id,
    question: r.question,
    status: r.status,
    answer: r.status === "answered" || r.status === "merged" ? r.answer : null,
    createdAt: r.created_at,
  }));
}

export async function countOpenDoubts(): Promise<number> {
  const { count } = await adminClient().from("doubt_submissions").select("id", { count: "exact", head: true }).eq("status", "submitted");
  return count ?? 0;
}
