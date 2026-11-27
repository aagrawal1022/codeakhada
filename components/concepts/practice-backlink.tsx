import { PendingLink } from "@/components/ui/pending-link";
import { resolvePractice } from "@/lib/concepts/content";

/**
 * "This tests: Sharding → Why did Notion pick 480…" for a question that carries concept slugs.
 * Render only where the question's day is closed for the viewer or the viewer has submitted.
 */
export function PracticeBacklink({ conceptSlug, doubtSlug, className }: { conceptSlug: string | null; doubtSlug: string | null; className?: string }) {
  const target = resolvePractice(conceptSlug, doubtSlug);
  if (!target) return null;
  return (
    <p className={className}>
      <span className="text-fg-muted">This tests </span>
      <PendingLink href={target.conceptHref} className="font-semibold hover:text-accent">
        {target.conceptTitle}
      </PendingLink>
      {target.doubt && (
        <>
          <span aria-hidden className="text-fg-faint">
            {" "}
            →{" "}
          </span>
          <PendingLink href={target.doubt.href} className="text-accent hover:text-accent-strong">
            {target.doubt.question}
          </PendingLink>
        </>
      )}
    </p>
  );
}
