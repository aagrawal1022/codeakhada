import "server-only";

/** Secret-bearing env. Only modules under lib/server and actions may import this. */
export function serverEnv() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set.");
  }
  return {
    serviceRoleKey,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? null,
    graderModel: process.env.GRADER_MODEL || "claude-opus-5-5",
    /** Drafts answers to learner doubts for the admin queue; falls back to the grader model. */
    drafterModel: process.env.DRAFTER_MODEL || process.env.GRADER_MODEL || "claude-opus-5-5",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  };
}
