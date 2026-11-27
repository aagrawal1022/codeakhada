"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { getServerTrailSnapshot, getTrailSnapshot, parseTrail, subscribeTrail, writeTrail } from "./trail-store";

/**
 * Breadcrumb of how the learner got here: "Sharding → Does sharding happen in NoSQL? → NoSQL data models".
 * Lives in sessionStorage, written by <TrailLink>; shown only when the trail was built for this page.
 */
export function DoubtTrail({ conceptSlug, conceptTitle }: { conceptSlug: string; conceptTitle: string }) {
  const here = `/concepts/${conceptSlug}`;
  const trail = parseTrail(useSyncExternalStore(subscribeTrail, getTrailSnapshot, getServerTrailSnapshot));
  const steps = trail && trail.to === here ? trail.steps : [];

  // A trail built for another page is stale once the learner lands anywhere else.
  useEffect(() => {
    if (trail && trail.to !== here) writeTrail(null);
  }, [trail, here]);

  if (steps.length === 0) return null;

  // Crumbs come in pairs (concept, doubt). Following one keeps the pairs before it.
  const follow = (index: number) => {
    const target = steps[index].href.split("#")[0];
    writeTrail({ steps: steps.slice(0, index - (index % 2)), to: target });
  };

  return (
    <nav
      aria-label="Doubt trail"
      className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border bg-bg-elevated px-3 py-2 text-xs"
    >
      <span className="text-fg-faint">Trail</span>
      {steps.map((s, i) => (
        <span key={`${s.href}-${i}`} className="flex items-center gap-2">
          <Link href={s.href} onClick={() => follow(i)} className="text-fg-muted hover:text-fg">
            {s.label}
          </Link>
          <span aria-hidden className="text-fg-faint">
            →
          </span>
        </span>
      ))}
      <span className="font-semibold text-accent">{conceptTitle}</span>
      <button type="button" onClick={() => writeTrail(null)} className="ml-auto text-fg-faint hover:text-fg">
        Clear
      </button>
    </nav>
  );
}
