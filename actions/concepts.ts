"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { getConcept } from "@/lib/concepts/content";
import { SLUG_RE } from "@/lib/concepts/schema";
import { adminClient } from "@/lib/server/admin-client";
import type { ActionResult } from "@/actions/challenge";

const schema = z.object({
  concept: z.string().regex(SLUG_RE),
  doubt: z.string().regex(SLUG_RE),
  explored: z.boolean(),
});

/**
 * Marks a doubt explored (or not) for the signed-in learner. Idempotent: marking twice is one
 * row, unmarking a missing row is fine. Guests have a real user id, so their marks persist and
 * survive linking Google.
 */
export async function setDoubtExplored(input: { concept: string; doubt: string; explored: boolean }): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in to keep your progress." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid doubt." };
  const { concept, doubt, explored } = parsed.data;
  const node = getConcept(concept);
  if (!node || !node.doubts.some((d) => d.slug === doubt)) return { ok: false, error: "Unknown doubt." };

  const db = adminClient();
  const { error } = explored
    ? await db
        .from("doubt_progress")
        .upsert({ user_id: session.user.id, concept_slug: concept, doubt_slug: doubt }, { onConflict: "user_id,concept_slug,doubt_slug", ignoreDuplicates: true })
    : await db.from("doubt_progress").delete().match({ user_id: session.user.id, concept_slug: concept, doubt_slug: doubt });
  if (error) {
    console.error("setDoubtExplored", error);
    return { ok: false, error: "Could not save your progress." };
  }
  revalidatePath(`/u/${session.profile.handle}`);
  return { ok: true, data: undefined };
}
