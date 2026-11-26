"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { PlayerQuestion } from "@/lib/challenge/types";
import { Button } from "@/components/ui/button";
import { Countdown } from "@/components/ui/countdown";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils/format";
import { AnswerInput } from "./answer-input";

type Result = { ok: true; data: undefined } | { ok: false; error: string };

interface ChallengeRunnerProps {
  questions: PlayerQuestion[];
  /** Server-rendered question bodies, one per question in the same order. */
  cards: ReactNode[];
  initialAnswers: Record<string, string>;
  closesAt: string;
  saveDraft: (input: { questionId: string; answer: string }) => Promise<Result>;
  submit: (input: { answers: Record<string, string> }) => Promise<Result>;
}

const AUTOSAVE_MS = 800;

export function ChallengeRunner({ questions, cards, initialAnswers, closesAt, saveDraft, submit }: ChallengeRunnerProps) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers);
  const [reviewing, setReviewing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [isPending, startTransition] = useTransition();
  const timers = useRef<Record<string, number>>({});

  const current = questions[index];
  const answered = useMemo(
    () => questions.filter((q) => (answers[q.id] ?? "").trim().length > 0).length,
    [questions, answers],
  );

  const flushDraft = useCallback(
    (questionId: string, value: string) => {
      setSaveState("saving");
      void saveDraft({ questionId, answer: value }).then((res) => {
        setSaveState(res.ok ? "saved" : "error");
      });
    },
    [saveDraft],
  );

  const onChange = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    window.clearTimeout(timers.current[questionId]);
    timers.current[questionId] = window.setTimeout(() => flushDraft(questionId, value), AUTOSAVE_MS);
  };

  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach((id) => window.clearTimeout(id));
  }, []);

  const onSubmit = () => {
    setError(null);
    startTransition(async () => {
      const res = await submit({ answers });
      if (!res.ok) {
        setError(res.error);
        setConfirming(false);
        return;
      }
      router.refresh();
    });
  };

  const onElapsed = useCallback(() => router.refresh(), [router]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 text-sm">
        <ol className="flex items-center gap-1.5" aria-label="Questions">
          {questions.map((q, i) => {
            const done = (answers[q.id] ?? "").trim().length > 0;
            return (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => {
                    setReviewing(false);
                    setIndex(i);
                  }}
                  aria-current={!reviewing && i === index ? "step" : undefined}
                  aria-label={`Question ${i + 1}${done ? ", answered" : ""}`}
                  className={cn(
                    "h-8 w-8 rounded-lg border font-mono text-xs transition-colors",
                    !reviewing && i === index
                      ? "border-accent text-accent"
                      : done
                        ? "border-success/50 text-success"
                        : "border-border text-fg-muted hover:border-border-strong",
                  )}
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="flex items-center gap-3 text-fg-muted">
          <span className="hidden sm:inline text-xs">
            {saveState === "saving" && "Saving…"}
            {saveState === "saved" && "Saved"}
            {saveState === "error" && <span className="text-danger">Not saved</span>}
          </span>
          <span className="text-xs">
            Closes in <Countdown target={closesAt} onElapsed={onElapsed} className="text-fg" />
          </span>
        </div>
      </div>

      {!reviewing && current && (
        <div className="relative">
          {cards[index]}
          <div className="rounded-card border border-border border-t-0 rounded-t-none bg-surface p-5 sm:p-7 -mt-px">
            <AnswerInput
              questionId={current.id}
              type={current.type}
              options={current.options}
              value={answers[current.id] ?? ""}
              onChange={(v) => onChange(current.id, v)}
            />
          </div>
        </div>
      )}

      {reviewing && (
        <section className="rounded-card border border-border bg-surface p-5 sm:p-7">
          <h2 className="text-xl font-bold">Review before you submit</h2>
          <p className="mt-1 text-sm text-fg-muted">
            {answered} of {questions.length} answered. You cannot change answers after submitting.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {questions.map((q, i) => {
              const value = (answers[q.id] ?? "").trim();
              return (
                <li key={q.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <button
                    type="button"
                    className="text-left hover:text-accent"
                    onClick={() => {
                      setReviewing(false);
                      setIndex(i);
                    }}
                  >
                    <span className="font-mono text-fg-muted mr-2">Q{i + 1}</span>
                    {q.topic}
                  </button>
                  <span className={cn("font-mono text-xs", value ? "text-success" : "text-danger")}>
                    {value ? (q.type === "mcq" ? `Option ${value}` : "Answered") : "Blank"}
                  </span>
                </li>
              );
            })}
          </ul>
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}
        </section>
      )}

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => (reviewing ? setReviewing(false) : setIndex((i) => Math.max(0, i - 1)))}
          disabled={!reviewing && index === 0}
        >
          Back
        </Button>
        {reviewing ? (
          <Button onClick={() => setConfirming(true)} disabled={isPending}>
            Submit answers
          </Button>
        ) : index < questions.length - 1 ? (
          <Button onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>Next</Button>
        ) : (
          <Button onClick={() => setReviewing(true)}>Review &amp; submit</Button>
        )}
      </div>

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-30 grid place-items-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm rounded-card border border-border bg-surface p-6">
            <h3 id="confirm-title" className="text-lg font-bold">
              Lock in your answers?
            </h3>
            <p className="mt-2 text-sm text-fg-muted">
              {answered < questions.length
                ? `${questions.length - answered} question${questions.length - answered === 1 ? "" : "s"} left blank and will score zero.`
                : "All questions answered."}{" "}
              This is your only attempt today.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)} disabled={isPending}>
                Keep editing
              </Button>
              <Button onClick={onSubmit} disabled={isPending} aria-busy={isPending || undefined}>
                {isPending && <Spinner />}
                {isPending ? "Submitting…" : "Submit"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
