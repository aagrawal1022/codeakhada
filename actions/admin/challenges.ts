"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { adminClient } from "@/lib/server/admin-client";
import { isValidDateParam, todayUtc } from "@/lib/challenge/date";
import { DAILY_RECIPE, QUESTIONS_PER_DAY } from "@/lib/challenge/types";
import type { ActionResult } from "@/actions/challenge";

const dateSchema = z.string().refine(isValidDateParam, "Invalid date.");

function revalidateDay(date: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/challenges/${date}`);
  revalidatePath("/play");
  revalidatePath("/");
}

/** Replace the question list for a day. Keeps the day in draft; points come from each question. */
export async function composeChallenge(input: { date: string; questionIds: string[] }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Admins only." };
  const parsed = z
    .object({ date: dateSchema, questionIds: z.array(z.string().uuid()).max(10) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const { date, questionIds } = parsed.data;
  if (new Set(questionIds).size !== questionIds.length) return { ok: false, error: "Duplicate question." };

  const db = adminClient();
  const { data: existing } = await db.from("challenges").select("status").eq("challenge_date", date).maybeSingle();
  if (existing?.status === "published" && date < todayUtc()) {
    return { ok: false, error: "That day is closed and cannot be edited." };
  }

  const { data: questions, error: qErr } = await db
    .from("questions")
    .select("id, default_points, status")
    .in("id", questionIds);
  if (qErr) return { ok: false, error: qErr.message };
  const byId = new Map((questions ?? []).map((q) => [q.id, q]));
  for (const id of questionIds) {
    const q = byId.get(id);
    if (!q) return { ok: false, error: "Unknown question." };
    if (q.status === "archived") return { ok: false, error: "An archived question cannot be used." };
  }

  const { error: cErr } = await db
    .from("challenges")
    .upsert({ challenge_date: date }, { onConflict: "challenge_date", ignoreDuplicates: true });
  if (cErr) return { ok: false, error: cErr.message };

  const { error: delErr } = await db.from("challenge_questions").delete().eq("challenge_date", date);
  if (delErr) return { ok: false, error: delErr.message };

  if (questionIds.length) {
    const rows = questionIds.map((id, i) => ({
      challenge_date: date,
      question_id: id,
      position: i + 1,
      points: byId.get(id)!.default_points,
    }));
    const { error: insErr } = await db.from("challenge_questions").insert(rows);
    if (insErr) return { ok: false, error: insErr.message };
  }

  revalidateDay(date);
  return { ok: true, data: undefined };
}

/** Fill a day from the pool of ready, never-used questions following the daily recipe. */
export async function autoComposeChallenge(input: { date: string }): Promise<ActionResult<{ picked: number }>> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Admins only." };
  const parsed = z.object({ date: dateSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid date." };
  const { date } = parsed.data;

  const db = adminClient();
  const { data: used } = await db.from("challenge_questions").select("question_id");
  const usedIds = new Set((used ?? []).map((u) => u.question_id));

  const { data: pool, error } = await db
    .from("questions")
    .select("id, type, created_at")
    .eq("status", "ready")
    .order("created_at", { ascending: true });
  if (error) return { ok: false, error: error.message };

  const available = (pool ?? []).filter((q) => !usedIds.has(q.id));
  const picked: string[] = [];
  for (const slot of DAILY_RECIPE) {
    const types = slot.type === "subjective" ? ["subjective", "design"] : [slot.type];
    const candidates = available.filter((q) => types.includes(q.type) && !picked.includes(q.id));
    for (let i = 0; i < slot.count; i++) {
      const choice = candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0];
      if (!choice) break;
      picked.push(choice.id);
    }
  }
  if (picked.length < QUESTIONS_PER_DAY) {
    return {
      ok: false,
      error: `Only ${picked.length} of ${QUESTIONS_PER_DAY} slots could be filled. Add more ready questions.`,
    };
  }
  const res = await composeChallenge({ date, questionIds: picked });
  return res.ok ? { ok: true, data: { picked: picked.length } } : res;
}

export async function publishChallenge(input: { date: string; title?: string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Admins only." };
  const parsed = z.object({ date: dateSchema, title: z.string().trim().max(80).optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const { date, title } = parsed.data;
  if (date < todayUtc()) return { ok: false, error: "Cannot publish a past day." };

  const db = adminClient();
  const { count } = await db
    .from("challenge_questions")
    .select("question_id", { count: "exact", head: true })
    .eq("challenge_date", date);
  if ((count ?? 0) !== QUESTIONS_PER_DAY) {
    return { ok: false, error: `A day needs exactly ${QUESTIONS_PER_DAY} questions before publishing.` };
  }

  const { error } = await db
    .from("challenges")
    .update({ status: "published", published_at: new Date().toISOString(), title: title || null })
    .eq("challenge_date", date);
  if (error) return { ok: false, error: error.message };

  revalidateDay(date);
  return { ok: true, data: undefined };
}

/** Pull a day back to draft. Refused once anyone has started it. */
export async function unpublishChallenge(input: { date: string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Admins only." };
  const parsed = z.object({ date: dateSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid date." };
  const { date } = parsed.data;

  const db = adminClient();
  const { count } = await db
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("challenge_date", date);
  if ((count ?? 0) > 0) return { ok: false, error: "Players have already started this day." };

  const { error } = await db
    .from("challenges")
    .update({ status: "draft", published_at: null })
    .eq("challenge_date", date);
  if (error) return { ok: false, error: error.message };
  revalidateDay(date);
  return { ok: true, data: undefined };
}
