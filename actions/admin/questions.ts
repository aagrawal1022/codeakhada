"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { adminClient } from "@/lib/server/admin-client";
import type { ActionResult } from "@/actions/challenge";
import { getConcept } from "@/lib/concepts/content";

export interface QuestionFormState {
  error: string | null;
}

const OPTION_KEYS = ["A", "B", "C", "D", "E"] as const;

const baseSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["mcq", "code_output", "subjective", "design"]),
  topic: z.string().trim().min(2).max(60),
  difficulty: z.coerce.number().int().min(1).max(5),
  default_points: z.coerce.number().int().min(1).max(100),
  status: z.enum(["draft", "ready", "archived"]),
  prompt: z.string().trim().min(10).max(8000),
  code: z.string().max(8000).optional(),
  language: z.string().trim().max(20).optional(),
  explanation: z.string().trim().max(8000),
  // Learn-section links, validated against the content graph below
  concept_slug: z.string().trim().max(80).optional(),
  doubt_slug: z.string().trim().max(80).optional(),
  // mcq
  options: z.array(z.object({ key: z.string(), text: z.string().trim().min(1).max(500) })).optional(),
  correct_option: z.string().optional(),
  // code_output
  accepted_outputs: z.array(z.string().min(1)).optional(),
  case_sensitive: z.boolean(),
  // subjective / design
  rubric: z.string().trim().max(8000).optional(),
  model_answer: z.string().trim().max(8000).optional(),
});

function parseForm(formData: FormData) {
  const str = (k: string) => (formData.get(k) ?? "").toString();
  const type = str("type");

  const options =
    type === "mcq"
      ? OPTION_KEYS.map((key) => ({ key, text: str(`opt_${key}`).trim() })).filter((o) => o.text.length > 0)
      : undefined;

  const accepted_outputs =
    type === "code_output"
      ? str("accepted_outputs")
          .replace(/\r\n?/g, "\n")
          .split(/\n===+\n/)
          .map((s) => s.replace(/^\n+|\n+$/g, ""))
          .filter((s) => s.length > 0)
      : undefined;

  return baseSchema.safeParse({
    id: str("id") || undefined,
    type,
    topic: str("topic"),
    difficulty: str("difficulty"),
    default_points: str("default_points"),
    status: str("status"),
    prompt: str("prompt"),
    code: str("code") || undefined,
    language: str("language") || undefined,
    explanation: str("explanation"),
    concept_slug: str("concept_slug") || undefined,
    doubt_slug: str("doubt_slug") || undefined,
    options,
    correct_option: str("correct_option") || undefined,
    accepted_outputs,
    case_sensitive: formData.get("case_sensitive") === "on",
    rubric: str("rubric") || undefined,
    model_answer: str("model_answer") || undefined,
  });
}

/** Create or update a question and its answer key. Used with useActionState. */
export async function saveQuestion(_prev: QuestionFormState, formData: FormData): Promise<QuestionFormState> {
  const session = await getAdminSession();
  if (!session) return { error: "Admins only." };

  const parsed = parseForm(formData);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `${issue.path.join(".") || "form"}: ${issue.message}` };
  }
  const q = parsed.data;

  if (q.type === "mcq") {
    if (!q.options || q.options.length < 2) return { error: "MCQ needs at least two options." };
    if (!q.correct_option || !q.options.some((o) => o.key === q.correct_option)) {
      return { error: "Pick which option is correct." };
    }
  }
  if (q.type === "code_output" && (!q.accepted_outputs || q.accepted_outputs.length === 0)) {
    return { error: "Code output needs at least one accepted output." };
  }
  if ((q.type === "subjective" || q.type === "design") && !q.rubric) {
    return { error: "Subjective and design questions need a rubric for the grader." };
  }
  if (q.status === "ready" && !q.explanation) {
    return { error: "Add an explanation before marking a question ready." };
  }
  if (q.doubt_slug && !q.concept_slug) return { error: "A doubt needs its concept." };
  if (q.concept_slug) {
    const concept = getConcept(q.concept_slug);
    if (!concept) return { error: `Unknown concept "${q.concept_slug}".` };
    if (q.doubt_slug && !concept.doubts.some((d) => d.slug === q.doubt_slug)) {
      return { error: `"${q.doubt_slug}" is not a doubt of ${concept.title}.` };
    }
  }

  const db = adminClient();
  const questionRow = {
    type: q.type,
    topic: q.topic,
    difficulty: q.difficulty,
    default_points: q.default_points,
    status: q.status,
    prompt: q.prompt,
    code: q.code ?? null,
    language: q.language ?? null,
    options: q.type === "mcq" ? q.options : null,
    concept_slug: q.concept_slug ?? null,
    doubt_slug: q.concept_slug ? (q.doubt_slug ?? null) : null,
  };

  let id = q.id;
  if (id) {
    const { error } = await db.from("questions").update(questionRow).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await db
      .from("questions")
      .insert({ ...questionRow, created_by: session.user.id })
      .select("id")
      .single();
    if (error || !data) return { error: error?.message ?? "Insert failed." };
    id = data.id;
  }

  const { error: keyErr } = await db.from("question_answers").upsert(
    {
      question_id: id,
      correct_option: q.type === "mcq" ? q.correct_option : null,
      accepted_outputs: q.type === "code_output" ? q.accepted_outputs : null,
      case_sensitive: q.case_sensitive,
      rubric: q.rubric ?? null,
      model_answer: q.model_answer ?? null,
      explanation: q.explanation,
    },
    { onConflict: "question_id" },
  );
  if (keyErr) return { error: keyErr.message };

  revalidatePath("/admin/questions");
  redirect(`/admin/questions?saved=${id}`);
}

export async function archiveQuestion(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) return;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  await adminClient().from("questions").update({ status: "archived" }).eq("id", id.data);
  revalidatePath("/admin/questions");
}

export async function setQuestionStatus(id: string, status: "draft" | "ready" | "archived"): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Admins only." };
  const { error } = await adminClient().from("questions").update({ status }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/questions");
  return { ok: true, data: undefined };
}
