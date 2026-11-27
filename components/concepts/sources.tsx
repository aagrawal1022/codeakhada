import type { Source } from "@/lib/concepts/schema";

/** Credited sources for a concept or a doubt. */
export function Sources({ sources, heading = "Sources", className }: { sources: Source[]; heading?: string; className?: string }) {
  if (sources.length === 0) return null;
  return (
    <section className={className} aria-label={heading}>
      <h2 className="text-sm font-semibold">{heading}</h2>
      <ul className="mt-2 space-y-1.5 text-sm text-fg-muted">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} rel="noopener noreferrer" target="_blank" className="hover:text-fg">
              {s.title}
              {s.author ? `, ${s.author}` : ""} ↗
            </a>
            {s.note && <span className="block text-xs text-fg-faint">{s.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
