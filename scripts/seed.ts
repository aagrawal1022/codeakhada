/**
 * Seed questions (and optionally challenges) from supabase/seed/*.local.json.
 * Those files are gitignored on purpose: the repo is public and must never contain content.
 *
 *   npm run seed                 # import every supabase/seed/*.local.json
 *   npm run seed -- week-1       # import only files whose name contains "week-1"
 *
 * File shape:
 * {
 *   "questions": [{
 *     "ref": "js-closures-001",          // stable key; re-running updates instead of duplicating
 *     "type": "mcq" | "code_output" | "subjective" | "design",
 *     "topic": "JavaScript", "difficulty": 2, "points": 15, "status": "ready",
 *     "prompt": "...", "code": "...", "language": "js",
 *     "options": [{ "key": "A", "text": "..." }],           // mcq
 *     "answer": {
 *       "correct_option": "B",                              // mcq
 *       "accepted_outputs": ["..."], "case_sensitive": false, // code_output
 *       "rubric": "...", "model_answer": "...",             // subjective / design
 *       "explanation": "..."
 *     }
 *   }],
 *   "challenges": [{ "date": "2026-12-01", "title": "Opening day", "publish": true, "refs": ["js-closures-001", ...] }]
 * }
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/supabase/database.types";
import { getConcept } from "../lib/concepts/content";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

type QType = Database["public"]["Enums"]["question_type"];
type QStatus = Database["public"]["Enums"]["question_status"];

interface SeedQuestion {
  ref: string;
  type: QType;
  topic: string;
  difficulty?: number;
  points?: number;
  status?: QStatus;
  prompt: string;
  code?: string;
  language?: string;
  options?: { key: string; text: string }[];
  /** Learn-section links: content/concepts/<concept>/doubts/<doubt>.mdx must exist. */
  concept?: string;
  doubt?: string;
  answer: {
    correct_option?: string;
    accepted_outputs?: string[];
    case_sensitive?: boolean;
    rubric?: string;
    model_answer?: string;
    explanation: string;
  };
}

interface SeedFile {
  questions?: SeedQuestion[];
  challenges?: { date: string; title?: string; publish?: boolean; refs: string[] }[];
}

const DEFAULT_POINTS: Record<QType, number> = { mcq: 15, code_output: 20, subjective: 35, design: 35 };

const db = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const filter = process.argv[2] ?? "";
const dir = join(process.cwd(), "supabase", "seed");
const files = readdirSync(dir).filter((f) => f.endsWith(".local.json") && f.includes(filter));
if (files.length === 0) {
  console.error(`No *.local.json files in ${dir}${filter ? ` matching "${filter}"` : ""}.`);
  process.exit(1);
}

function validate(q: SeedQuestion, file: string) {
  const where = `${file} › ${q.ref}`;
  if (!q.ref || !q.type || !q.topic || !q.prompt || !q.answer) throw new Error(`${where}: missing required fields`);
  if (q.type === "mcq") {
    if (!q.options || q.options.length < 2) throw new Error(`${where}: mcq needs options`);
    if (!q.options.some((o) => o.key === q.answer.correct_option)) throw new Error(`${where}: correct_option not in options`);
  }
  if (q.type === "code_output" && !(q.answer.accepted_outputs?.length)) throw new Error(`${where}: code_output needs accepted_outputs`);
  if ((q.type === "subjective" || q.type === "design") && !q.answer.rubric) throw new Error(`${where}: needs a rubric`);
  if (!q.answer.explanation) throw new Error(`${where}: needs an explanation`);
  if (q.doubt && !q.concept) throw new Error(`${where}: doubt needs a concept`);
  if (q.concept) {
    const concept = getConcept(q.concept);
    if (!concept) throw new Error(`${where}: unknown concept "${q.concept}"`);
    if (q.doubt && !concept.doubts.some((d) => d.slug === q.doubt)) throw new Error(`${where}: "${q.doubt}" is not a doubt of ${q.concept}`);
  }
}

async function main() {
  const refToId = new Map<string, string>();
  let imported = 0;

  for (const file of files) {
    const seed = JSON.parse(readFileSync(join(dir, file), "utf8")) as SeedFile;
    for (const q of seed.questions ?? []) {
      validate(q, file);
      const { data, error } = await db
        .from("questions")
        .upsert(
          {
            source_ref: q.ref,
            type: q.type,
            topic: q.topic,
            difficulty: q.difficulty ?? 3,
            default_points: q.points ?? DEFAULT_POINTS[q.type],
            status: q.status ?? "ready",
            prompt: q.prompt,
            code: q.code ?? null,
            language: q.language ?? null,
            options: q.type === "mcq" ? q.options : null,
            concept_slug: q.concept ?? null,
            doubt_slug: q.concept ? (q.doubt ?? null) : null,
          },
          { onConflict: "source_ref" },
        )
        .select("id")
        .single();
      if (error || !data) throw new Error(`${file} › ${q.ref}: ${error?.message}`);
      refToId.set(q.ref, data.id);

      const { error: keyErr } = await db.from("question_answers").upsert(
        {
          question_id: data.id,
          correct_option: q.answer.correct_option ?? null,
          accepted_outputs: q.answer.accepted_outputs ?? null,
          case_sensitive: q.answer.case_sensitive ?? false,
          rubric: q.answer.rubric ?? null,
          model_answer: q.answer.model_answer ?? null,
          explanation: q.answer.explanation,
        },
        { onConflict: "question_id" },
      );
      if (keyErr) throw new Error(`${file} › ${q.ref} key: ${keyErr.message}`);
      imported++;
    }

    for (const c of seed.challenges ?? []) {
      const ids: string[] = [];
      for (const ref of c.refs) {
        let id = refToId.get(ref);
        if (!id) {
          const { data } = await db.from("questions").select("id").eq("source_ref", ref).maybeSingle();
          id = data?.id;
        }
        if (!id) throw new Error(`${file} › challenge ${c.date}: unknown ref ${ref}`);
        ids.push(id);
      }
      const { data: existing } = await db.from("challenges").select("status").eq("challenge_date", c.date).maybeSingle();
      if (existing?.status === "published") {
        console.log(`skip ${c.date}: already published`);
        continue;
      }
      await db.from("challenges").upsert({ challenge_date: c.date, title: c.title ?? null }, { onConflict: "challenge_date" });
      await db.from("challenge_questions").delete().eq("challenge_date", c.date);
      const { data: qs } = await db.from("questions").select("id, default_points").in("id", ids);
      const pts = new Map((qs ?? []).map((q) => [q.id, q.default_points]));
      const { error } = await db.from("challenge_questions").insert(
        ids.map((id, i) => ({ challenge_date: c.date, question_id: id, position: i + 1, points: pts.get(id) ?? 15 })),
      );
      if (error) throw new Error(`${file} › challenge ${c.date}: ${error.message}`);
      if (c.publish && ids.length === 5) {
        await db
          .from("challenges")
          .update({ status: "published", published_at: new Date().toISOString() })
          .eq("challenge_date", c.date);
      }
      console.log(`composed ${c.date} (${ids.length} questions, ${c.publish && ids.length === 5 ? "published" : "draft"})`);
    }
  }
  console.log(`Imported ${imported} questions from ${files.length} file(s).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
