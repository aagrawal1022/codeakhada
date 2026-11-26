"use client";

import type { McqOption, QuestionType } from "@/lib/challenge/types";
import { cn } from "@/lib/utils/format";

interface AnswerInputProps {
  questionId: string;
  type: QuestionType;
  options: McqOption[] | null;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function AnswerInput({ questionId, type, options, value, onChange, disabled }: AnswerInputProps) {
  if (type === "mcq") {
    return (
      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="sr-only">Choose one option</legend>
        {(options ?? []).map((opt) => {
          const selected = value === opt.key;
          return (
            <label
              key={opt.key}
              className={cn(
                "flex items-start gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors",
                selected
                  ? "border-accent bg-accent/10"
                  : "border-border bg-bg-elevated hover:border-border-strong",
                disabled && "cursor-default",
              )}
            >
              <input
                type="radio"
                name={`q-${questionId}`}
                value={opt.key}
                checked={selected}
                onChange={() => onChange(opt.key)}
                className="sr-only"
              />
              <span
                className={cn(
                  "mt-0.5 h-6 w-6 shrink-0 rounded-md border text-xs font-mono font-semibold grid place-items-center",
                  selected ? "border-accent bg-accent text-accent-ink" : "border-border-strong text-fg-muted",
                )}
              >
                {opt.key}
              </span>
              <span className="text-[15px] leading-relaxed">{opt.text}</span>
            </label>
          );
        })}
      </fieldset>
    );
  }

  if (type === "code_output") {
    return (
      <div className="space-y-2">
        <label htmlFor={`a-${questionId}`} className="text-sm text-fg-muted">
          What does this print? Enter the exact output.
        </label>
        <textarea
          id={`a-${questionId}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          rows={4}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="w-full rounded-xl border border-border bg-bg-elevated px-4 py-3 font-mono text-sm focus:border-accent outline-none"
          placeholder="Output…"
        />
        <p className="text-xs text-fg-faint">Whitespace at line ends and letter case are ignored unless stated.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label htmlFor={`a-${questionId}`} className="text-sm text-fg-muted">
        {type === "design" ? "Describe your design. Cover trade-offs, not just components." : "Your answer"}
      </label>
      <textarea
        id={`a-${questionId}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={10}
        className="w-full rounded-xl border border-border bg-bg-elevated px-4 py-3 text-[15px] leading-relaxed focus:border-accent outline-none"
        placeholder="Write in plain English. Bullet points are fine."
      />
      <p className="text-xs text-fg-faint">{value.length.toLocaleString()} / 6,000 characters</p>
    </div>
  );
}
