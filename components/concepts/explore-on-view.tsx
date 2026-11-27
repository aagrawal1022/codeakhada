"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useReader } from "./reader-context";

const DWELL_MS = 3000;

/** Marks the doubt explored once its answer has been in the viewport for three seconds. */
export function ExploreOnView({ slug, children }: { slug: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { explored, setExplored } = useReader();
  const done = explored.has(slug);

  useEffect(() => {
    if (done || !ref.current) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timer ??= window.setTimeout(() => setExplored(slug, true), DWELL_MS);
        } else if (timer) {
          window.clearTimeout(timer);
          timer = undefined;
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [done, slug, setExplored]);

  return <div ref={ref}>{children}</div>;
}
