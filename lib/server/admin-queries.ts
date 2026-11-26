import "server-only";

import { adminClient } from "./admin-client";
import { addDays, todayUtc } from "@/lib/challenge/date";
import type { Database } from "@/lib/supabase/database.types";

export type QuestionRow = Database["public"]["Tables"]["questions"]["Row"];
export type QuestionAnswerRow = Database["public"]["Tables"]["question_answers"]["Row"];
export type QuestionStatus = Database["public"]["Enums"]["question_status"];
export type QuestionType = Database["public"]["Enums"]["question_type"];

export interface QuestionWithKey extends QuestionRow {
  key: QuestionAnswerRow | null;
  used_on: string[];
}

export async function listQuestions(filter: { type?: QuestionType; status?: QuestionStatus }): Promise<QuestionWithKey[]> {
  const db = adminClient();
  let query = db
    .from("questions")
    .select("*, key:question_answers(*), usage:challenge_questions(challenge_date)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (filter.type) query = query.eq("type", filter.type);
  if (filter.status) query = query.eq("status", filter.status);
  else query = query.neq("status", "archived");
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { key, usage, ...q } = row;
    return {
      ...q,
      key: Array.isArray(key) ? (key[0] ?? null) : key,
      used_on: (usage ?? []).map((u) => u.challenge_date).sort(),
    };
  });
}

export async function getQuestionWithKey(id: string): Promise<QuestionWithKey | null> {
  const db = adminClient();
  const { data } = await db
    .from("questions")
    .select("*, key:question_answers(*), usage:challenge_questions(challenge_date)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const { key, usage, ...q } = data;
  return {
    ...q,
    key: Array.isArray(key) ? (key[0] ?? null) : key,
    used_on: (usage ?? []).map((u) => u.challenge_date).sort(),
  };
}

export interface DayOverview {
  date: string;
  status: "none" | "draft" | "published";
  questionCount: number;
  title: string | null;
  submitted: number;
}

/** Status of each day from yesterday through the next `days` days. */
export async function getUpcomingDays(days = 10): Promise<DayOverview[]> {
  const db = adminClient();
  const start = addDays(todayUtc(), -1);
  const end = addDays(todayUtc(), days);
  const [{ data: challenges }, { data: counts }, { data: participation }] = await Promise.all([
    db.from("challenges").select("challenge_date, status, title").gte("challenge_date", start).lte("challenge_date", end),
    db.from("challenge_questions").select("challenge_date").gte("challenge_date", start).lte("challenge_date", end),
    db.from("challenge_participation").select("challenge_date, submitted_count").gte("challenge_date", start).lte("challenge_date", end),
  ]);
  const byDate = new Map((challenges ?? []).map((c) => [c.challenge_date, c]));
  const qCount = new Map<string, number>();
  for (const row of counts ?? []) qCount.set(row.challenge_date, (qCount.get(row.challenge_date) ?? 0) + 1);
  const subs = new Map((participation ?? []).map((p) => [p.challenge_date, p.submitted_count ?? 0]));

  const out: DayOverview[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const c = byDate.get(d);
    out.push({
      date: d,
      status: c ? c.status : "none",
      questionCount: qCount.get(d) ?? 0,
      title: c?.title ?? null,
      submitted: subs.get(d) ?? 0,
    });
  }
  return out;
}

export interface ComposerData {
  status: "none" | "draft" | "published";
  title: string | null;
  selected: QuestionWithKey[];
  pool: QuestionWithKey[];
}

export async function getComposerData(date: string): Promise<ComposerData> {
  const db = adminClient();
  const [{ data: challenge }, { data: slots }, pool] = await Promise.all([
    db.from("challenges").select("status, title").eq("challenge_date", date).maybeSingle(),
    db.from("challenge_questions").select("question_id, position").eq("challenge_date", date).order("position"),
    listQuestions({ status: "ready" }),
  ]);
  const selectedIds = (slots ?? []).map((s) => s.question_id);
  const all = new Map(pool.map((q) => [q.id, q]));
  // Selected questions may be drafts; fetch any that are not in the ready pool.
  const missing = selectedIds.filter((id) => !all.has(id));
  if (missing.length) {
    for (const id of missing) {
      const q = await getQuestionWithKey(id);
      if (q) all.set(q.id, q);
    }
  }
  return {
    status: challenge ? challenge.status : "none",
    title: challenge?.title ?? null,
    selected: selectedIds.map((id) => all.get(id)!).filter(Boolean),
    pool: pool.filter((q) => !selectedIds.includes(q.id) && q.used_on.length === 0),
  };
}

export async function getGradingFailures(): Promise<number> {
  const { count } = await adminClient()
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("grading_status", "failed");
  return count ?? 0;
}

export async function countReadyByType(): Promise<Record<QuestionType, number>> {
  const { data: used } = await adminClient().from("challenge_questions").select("question_id");
  const usedIds = new Set((used ?? []).map((u) => u.question_id));
  const { data } = await adminClient().from("questions").select("id, type").eq("status", "ready");
  const out: Record<QuestionType, number> = { mcq: 0, code_output: 0, subjective: 0, design: 0 };
  for (const q of data ?? []) if (!usedIds.has(q.id)) out[q.type] += 1;
  return out;
}
