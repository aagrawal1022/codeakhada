/**
 * Fails the build when the concept graph under content/concepts is broken.
 * Runs as `prebuild`; also `npm run concepts:check`.
 */
import { listConcepts, validateGraph } from "../lib/concepts/content";

const problems = validateGraph();
if (problems.length) {
  console.error(`\nConcept graph is invalid (${problems.length}):`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error("\nFix the files above. Each doubt must anchor to an existing \"##\" section and every related link must resolve.\n");
  process.exit(1);
}
const concepts = listConcepts();
const doubts = concepts.reduce((n, c) => n + c.doubts.length, 0);
console.log(`Concept graph ok: ${concepts.length} concept${concepts.length === 1 ? "" : "s"}, ${doubts} doubt${doubts === 1 ? "" : "s"}.`);
