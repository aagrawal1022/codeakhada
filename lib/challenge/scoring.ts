/**
 * Deterministic grading for MCQ and code-output questions. Pure functions, no I/O.
 * Subjective and design questions are graded in lib/server/grader.ts.
 */

/**
 * Normalise a code-output answer so cosmetic differences don't cost points:
 * trims each line, drops leading/trailing blank lines, collapses runs of spaces,
 * unifies quotes, and lowercases unless the question is case-sensitive.
 */
export function normaliseOutput(raw: string, caseSensitive = false): string {
  const lines = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim().replace(/[ \t]+/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"'));
  while (lines.length && lines[0] === "") lines.shift();
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  const joined = lines.join("\n");
  return caseSensitive ? joined : joined.toLowerCase();
}

export function gradeMcq(answer: string | null | undefined, correctOption: string | null, points: number): number {
  if (!answer || !correctOption) return 0;
  return answer.trim().toUpperCase() === correctOption.trim().toUpperCase() ? points : 0;
}

export function gradeCodeOutput(
  answer: string | null | undefined,
  acceptedOutputs: string[] | null,
  caseSensitive: boolean,
  points: number,
): number {
  if (!answer || !acceptedOutputs || acceptedOutputs.length === 0) return 0;
  const given = normaliseOutput(answer, caseSensitive);
  if (given === "") return 0;
  return acceptedOutputs.some((accepted) => normaliseOutput(accepted, caseSensitive) === given)
    ? points
    : 0;
}

/** Clamp an AI score into [0, points] and round to an integer. */
export function clampAiScore(score: number, points: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(points, Math.round(score)));
}

export function accuracy(earned: number, available: number): number {
  if (available <= 0) return 0;
  return Math.round((earned / available) * 1000) / 10;
}
