"use client";

import Link from "next/link";
import { useReader } from "./reader-context";

/** "11 doubts · 3 explored" in the concept header, live from the reader state. */
export function CoverageLine({ total, conceptSlug }: { total: number; conceptSlug: string }) {
  const { explored, signedIn } = useReader();
  return (
    <p className="mt-3 text-sm text-fg-muted">
      {total} doubt{total === 1 ? "" : "s"} answered along the way
      {signedIn !== null && (
        <>
          {" · "}
          <span className={explored.size > 0 ? "text-fg" : undefined}>
            {explored.size} of {total} explored
          </span>
        </>
      )}
      {signedIn === false && (
        <>
          {" · "}
          <Link href={`/login?next=${encodeURIComponent(`/concepts/${conceptSlug}`)}`} className="text-accent hover:text-accent-strong">
            sign in to keep your progress
          </Link>
        </>
      )}
    </p>
  );
}
