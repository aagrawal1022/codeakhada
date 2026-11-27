"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { doubtAnchorId } from "@/lib/concepts/schema";

interface ReaderState {
  /** Doubts whose answer is expanded right now. */
  open: ReadonlySet<string>;
  /** Doubts opened at least once on this page. Persisted per learner in #36. */
  explored: ReadonlySet<string>;
  show: (slug: string) => void;
  toggle: (slug: string) => void;
}

const ReaderContext = createContext<ReaderState | null>(null);

const HASH_RE = /^#doubt-([a-z0-9-]+)$/;

/** Shared open and explored state for the chips and the rail of one concept page. */
export function ConceptReader({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [explored, setExplored] = useState<ReadonlySet<string>>(() => new Set());

  const show = useCallback((slug: string) => {
    setOpen((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
    setExplored((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
  }, []);

  const toggle = useCallback(
    (slug: string) => {
      if (open.has(slug)) {
        setOpen((prev) => {
          const next = new Set(prev);
          next.delete(slug);
          return next;
        });
        if (window.location.hash === `#${doubtAnchorId(slug)}`) {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        }
        return;
      }
      show(slug);
      history.replaceState(null, "", `#${doubtAnchorId(slug)}`);
    },
    [open, show],
  );

  // Deep links (#doubt-<slug>) and in-page rail links open the doubt they name.
  useEffect(() => {
    const fromHash = () => {
      const m = HASH_RE.exec(window.location.hash);
      if (m) show(m[1]);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [show]);

  const value = useMemo(() => ({ open, explored, show, toggle }), [open, explored, show, toggle]);
  return <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>;
}

export function useReader(): ReaderState {
  const ctx = useContext(ReaderContext);
  if (!ctx) throw new Error("useReader must be used inside <ConceptReader>");
  return ctx;
}
