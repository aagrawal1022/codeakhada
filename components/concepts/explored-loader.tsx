import { connection } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getExploredForConcept } from "@/lib/server/progress";
import { ExploredHydrator } from "./explored-sync";

/**
 * Server island: reads the session (request time, so it lives inside Suspense) and the learner's
 * marks for this concept, then hands them to the client reader. The page around it stays static.
 */
export async function ExploredLoader({ conceptSlug }: { conceptSlug: string }) {
  await connection();
  const session = await getSession();
  const explored = session ? await getExploredForConcept(session.user.id, conceptSlug) : [];
  return <ExploredHydrator explored={explored} signedIn={session !== null} />;
}
