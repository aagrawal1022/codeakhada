"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession, getSession } from "@/lib/auth/session";
import { getConcept } from "@/lib/concepts/content";
import { doubtFileText, suggestDoubtSlug, validateDoubtFileText } from "@/lib/concepts/doubt-template";
import { RELATED_RE, SLUG_RE } from "@/lib/concepts/schema";
import { adminClient } from "@/lib/server/admin-client";
import { draftDoubtAnswer, type DoubtDraft } from "@/lib/server/doubt-drafter";
import type { MyDoubt } from "@/lib/server/doubt-queries";
import type { ActionResult } from "@/actions/challenge";

const SUBMISSIONS_PER_HOUR = 5;

const submitSchema = z.object({
  concept: z.string().regex(SLUG_RE),
  section: z.string().regex(SLUG_RE),
  question: z.string().trim().min(10, "Say a little more, at least 10 characters.").max(500, "Keep it under 500 characters."),
});

/** A learner (guests included) asks a doubt on a section. Rate limited per user. */
export async function submitDoubt(input: { concept: string; section: string; question: string }): Promise<ActionResult<MyDoubt>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in to ask a doubt." };
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid doubt." };
  const { concept, section, question } = parsed.data;
  const node = getConcept(concept);
  if (!node || !node.sections.some((s) => s.id === section)) return { ok: false, error: "Unknown section." };

  const db = adminClient();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db
    .from("doubt_submissions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", session.user.id)
    .gte("created_at", since);
  if ((count ?? 0) >= SUBMISSIONS_PER_HOUR) return { ok: false, error: "You have asked a lot in the last hour. Try again later." };

  const { data, error } = await db
    .from("doubt_submissions")
    .insert({ user_id: session.user.id, concept_slug: concept, section_id: section, question })
    .select("id, section_id, question, status, created_at")
    .single();
  if (error || !data) {
    console.error("submitDoubt", error);
    return { ok: false, error: "Could not save your doubt." };
  }
  return {
    ok: true,
    data: { id: data.id, sectionId: data.section_id, question: data.question, status: data.status, answer: null, createdAt: data.created_at },
  };
}

const idSchema = z.object({ id: z.string().uuid() });

/** Admin: ask Claude for a draft answer and store it unpublished on the row. */
export async function draftDoubt(input: { id: string }): Promise<ActionResult<DoubtDraft>> {
  if (!(await getAdminSession())) return { ok: false, error: "Admins only." };
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid id." };
  const db = adminClient();
  const { data: row } = await db.from("doubt_submissions").select("id, concept_slug, section_id, question, status").eq("id", parsed.data.id).maybeSingle();
  if (!row) return { ok: false, error: "Not found." };
  try {
    const draft = await draftDoubtAnswer({ conceptSlug: row.concept_slug, sectionId: row.section_id, question: row.question });
    if (row.status === "submitted") await db.from("doubt_submissions").update({ answer: draft.answer }).eq("id", row.id);
    return { ok: true, data: draft };
  } catch (err) {
    console.error("draftDoubt", err);
    return { ok: false, error: err instanceof Error ? err.message : "Drafting failed." };
  }
}

const answerSchema = z.object({ id: z.string().uuid(), answer: z.string().trim().min(10).max(6000) });

/** Admin: store the reply and release it to the asker. */
export async function answerDoubt(input: { id: string; answer: string }): Promise<ActionResult> {
  if (!(await getAdminSession())) return { ok: false, error: "Admins only." };
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "The answer needs between 10 and 6000 characters." };
  const { error } = await adminClient()
    .from("doubt_submissions")
    .update({ answer: parsed.data.answer, status: "answered", answered_at: new Date().toISOString() })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/doubts");
  return { ok: true, data: undefined };
}

const statusSchema = z.object({ id: z.string().uuid(), status: z.enum(["submitted", "merged", "dismissed"]) });

/** Admin: dismiss, mark merged after the file landed in a pull request, or reopen. */
export async function setDoubtStatus(input: { id: string; status: "submitted" | "merged" | "dismissed" }): Promise<ActionResult> {
  if (!(await getAdminSession())) return { ok: false, error: "Admins only." };
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid status." };
  const { error } = await adminClient().from("doubt_submissions").update({ status: parsed.data.status }).eq("id", parsed.data.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/doubts");
  return { ok: true, data: undefined };
}

const mergeSchema = z.object({
  id: z.string().uuid(),
  question: z.string().trim().min(10).max(200),
  slug: z.string().regex(SLUG_RE).optional(),
  related: z.array(z.string().regex(RELATED_RE)).max(6).default([]),
  body: z.string().trim().min(10).max(6000),
});

export interface MergeFile {
  path: string;
  text: string;
  problems: string[];
}

/** Admin: the doubt as a repo file to paste into a pull request. Nothing is written here. */
export async function mergeDoubtFile(input: {
  id: string;
  question: string;
  slug?: string;
  related: string[];
  body: string;
}): Promise<ActionResult<MergeFile>> {
  if (!(await getAdminSession())) return { ok: false, error: "Admins only." };
  const parsed = mergeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const { data: row } = await adminClient().from("doubt_submissions").select("concept_slug, section_id").eq("id", parsed.data.id).maybeSingle();
  if (!row) return { ok: false, error: "Not found." };
  const concept = getConcept(row.concept_slug);
  if (!concept) return { ok: false, error: "Concept no longer exists." };

  const allowed = new Set([
    ...concept.doubts.map((d) => `doubt:${concept.slug}/${d.slug}`),
    ...concept.related.map((r) => `concept:${r.slug}`),
  ]);
  const related = parsed.data.related.filter((r) => allowed.has(r));
  if (related.length === 0) related.push(`doubt:${concept.slug}/${concept.doubts[0]?.slug ?? ""}`);
  const slug = parsed.data.slug ?? suggestDoubtSlug(parsed.data.question);
  const problems: string[] = [];
  if (concept.doubts.some((d) => d.slug === slug)) problems.push(`a doubt named "${slug}" already exists in ${concept.slug}`);
  const text = doubtFileText({ question: parsed.data.question, anchors: [row.section_id], related, body: parsed.data.body });
  problems.push(...validateDoubtFileText(text));
  return { ok: true, data: { path: `content/concepts/${concept.slug}/doubts/${slug}.mdx`, text, problems } };
}
