import type { ReactNode } from "react";
import { cn } from "@/lib/utils/format";

type Kind = "note" | "tip" | "warn";

const styles: Record<Kind, { box: string; label: string }> = {
  note: { box: "border-info/40 bg-info/5", label: "text-info" },
  tip: { box: "border-success/40 bg-success/5", label: "text-success" },
  warn: { box: "border-danger/40 bg-danger/5", label: "text-danger" },
};

/** `<Callout kind="tip" title="Rule of thumb">…</Callout>` inside MDX. */
export function Callout({ kind = "note", title, children }: { kind?: Kind; title?: string; children: ReactNode }) {
  const s = styles[kind];
  return (
    <aside className={cn("callout mt-4 rounded-xl border px-4 py-3", s.box)}>
      <p className={cn("text-xs font-semibold uppercase tracking-wider", s.label)}>{title ?? kind}</p>
      <div className="mt-1 text-[15px] [&>p]:mt-0">{children}</div>
    </aside>
  );
}
