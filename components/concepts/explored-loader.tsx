import { connection } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getMyDoubtSubmissions } from "@/lib/server/doubt-queries";
import { getExploredForConcept } from "@/lib/server/progress";
import { ExploredHydrator } from "./explored-sync";

/**
 * Server island: reads the session (request time, so it lives inside Suspense), the learner's
 * explored marks and their own doubt submissions for this concept, then hands them to the
 * client reader. The page around it stays static.
 */
export async function ExploredLoader({ conceptSlug }: { conceptSlug: string }) {
  await connection();
  const session = await getSession();
  const [explored, mine] = session
    ? await Promise.all([getExploredForConcept(session.user.id, conceptSlug), getMyDoubtSubmissions(session.user.id, conceptSlug)])
    : [[], []];
  return <ExploredHydrator explored={explored} mine={mine} signedIn={session !== null} />;
}
