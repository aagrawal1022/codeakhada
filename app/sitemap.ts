import type { MetadataRoute } from "next";
import { listConcepts } from "@/lib/concepts/content";
import { conceptHref } from "@/lib/concepts/schema";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

/**
 * Static pages and every concept. Closed-day leaderboards and profiles come with #23.
 * Play, admin, login and auth are deliberately absent and disallowed in robots.ts.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const concepts = listConcepts();
  const newest = concepts.map((c) => c.updatedAt).sort().at(-1);
  return [
    { url: `${SITE}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/concepts`, lastModified: newest, changeFrequency: "weekly", priority: 0.9 },
    ...concepts.map((c) => ({
      url: `${SITE}${conceptHref(c.slug)}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: c.status === "published" ? 0.8 : 0.3,
    })),
    { url: `${SITE}/leaderboard`, changeFrequency: "daily", priority: 0.5 },
  ];
}
