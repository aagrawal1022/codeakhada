import "server-only";

import { adminClient } from "./admin-client";
import { listConcepts } from "@/lib/concepts/content";

/** Doubt slugs of one concept the user has explored. */
export async function getExploredForConcept(userId: string, conceptSlug: string): Promise<string[]> {
  const { data } = await adminClient()
    .from("doubt_progress")
    .select("doubt_slug")
    .eq("user_id", userId)
    .eq("concept_slug", conceptSlug);
  return (data ?? []).map((r) => r.doubt_slug);
}

export interface ConceptCoverage {
  slug: string;
  title: string;
  explored: number;
  total: number;
}

/** Coverage per published concept for a user. Marks for doubts that no longer exist are not counted. */
export async function getCoverage(userId: string): Promise<ConceptCoverage[]> {
  const { data } = await adminClient().from("doubt_progress").select("concept_slug, doubt_slug").eq("user_id", userId);
  const marks = new Map<string, Set<string>>();
  for (const row of data ?? []) {
    if (!marks.has(row.concept_slug)) marks.set(row.concept_slug, new Set());
    marks.get(row.concept_slug)!.add(row.doubt_slug);
  }
  return listConcepts()
    .filter((c) => c.status === "published" && c.doubts.length > 0)
    .map((c) => ({
      slug: c.slug,
      title: c.title,
      explored: c.doubts.filter((d) => marks.get(c.slug)?.has(d.slug)).length,
      total: c.doubts.length,
    }));
}
