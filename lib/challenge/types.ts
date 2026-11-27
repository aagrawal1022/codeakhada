import type { Database } from "@/lib/supabase/database.types";

export type QuestionType = Database["public"]["Enums"]["question_type"];
export type GradingStatus = Database["public"]["Enums"]["grading_status"];

export interface McqOption {
  key: string;
  text: string;
}

/** What a player may see while the challenge is open. Contains no answer data. */
export interface PlayerQuestion {
  id: string;
  type: QuestionType;
  position: number;
  points: number;
  topic: string;
  difficulty: number;
  prompt: string;
  code: string | null;
  language: string | null;
  options: McqOption[] | null;
  /** Learn-section links; shown to a player only after they submit (see 03-play-and-submit). */
  conceptSlug: string | null;
  doubtSlug: string | null;
}

export interface PlayerChallenge {
  date: string;
  title: string | null;
  questions: PlayerQuestion[];
  totalPoints: number;
}

export interface SubmissionState {
  id: string;
  startedAt: string;
  submittedAt: string | null;
  timeTakenMs: number | null;
  gradingStatus: GradingStatus;
  /** questionId -> saved answer (draft or final) */
  answers: Record<string, string>;
}

export const AI_GRADED_TYPES: readonly QuestionType[] = ["subjective", "design"];

export function isAiGraded(type: QuestionType): boolean {
  return AI_GRADED_TYPES.includes(type);
}

export const DEFAULT_POINTS: Record<QuestionType, number> = {
  mcq: 15,
  code_output: 20,
  subjective: 35,
  design: 35,
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  code_output: "Code output",
  subjective: "Subjective",
  design: "Design",
};

/** The fixed daily recipe from PLAN.md section 3. */
export const DAILY_RECIPE: { type: QuestionType; count: number }[] = [
  { type: "mcq", count: 3 },
  { type: "code_output", count: 1 },
  { type: "subjective", count: 1 }, // or design
];

export const QUESTIONS_PER_DAY = 5;
