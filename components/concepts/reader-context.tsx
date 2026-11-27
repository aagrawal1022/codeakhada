"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { setDoubtExplored } from "@/actions/concepts";
import { doubtAnchorId } from "@/lib/concepts/schema";
import type { MyDoubt } from "@/lib/server/doubt-queries";

interface ReaderState {
  /** Doubts whose answer is expanded right now. */
  open: ReadonlySet<string>;
  /** Doubts the learner has explored: from the database once hydrated, plus this visit's. */
  explored: ReadonlySet<string>;
  /** null until the server island reports whether there is a session. */
  signedIn: boolean | null;
  show: (slug: string) => void;
  toggle: (slug: string) => void;
  /** Mark explored (after three seconds in view, or by hand in the rail). Persists when signed in. */
  setExplored: (slug: string, value: boolean) => void;
  /** The learner's own doubt submissions on this concept, with answers once released. */
  mine: MyDoubt[];
  addMine: (doubt: MyDoubt) => void;
  hydrate: (explored: string[], signedIn: boolean, mine: MyDoubt[]) => void;
}

const ReaderContext = createContext<ReaderState | null>(null);

const HASH_RE = /^#doubt-([a-z0-9-]+)$/;

/** Shared open and explored state for the chips, the rail and the coverage line of one concept page. */
export function ConceptReader({ conceptSlug, children }: { conceptSlug: string; children: ReactNode }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [explored, setExploredSet] = useState<ReadonlySet<string>>(() => new Set());
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [mine, setMine] = useState<MyDoubt[]>([]);
  const signedInRef = useRef<boolean | null>(null);

  const show = useCallback((slug: string) => {
    setOpen((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)));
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

  const setExplored = useCallback(
    (slug: string, value: boolean) => {
      let changed = false;
      setExploredSet((prev) => {
        if (prev.has(slug) === value) return prev;
        changed = true;
        const next = new Set(prev);
        if (value) next.add(slug);
        else next.delete(slug);
        return next;
      });
      // Persist optimistically; a failure leaves the in-memory mark, which is the signed-out behaviour anyway.
      if (signedInRef.current) {
        void setDoubtExplored({ concept: conceptSlug, doubt: slug, explored: value }).then((res) => {
          if (!res.ok) console.warn("doubt progress not saved:", res.error);
        });
      }
      void changed;
    },
    [conceptSlug],
  );

  const addMine = useCallback((doubt: MyDoubt) => setMine((prev) => [...prev, doubt]), []);

  const hydrate = useCallback((fromServer: string[], isSignedIn: boolean, fromServerMine: MyDoubt[]) => {
    signedInRef.current = isSignedIn;
    setSignedIn(isSignedIn);
    setMine(fromServerMine);
    setExploredSet((prev) => {
      const next = new Set(prev);
      for (const slug of fromServer) next.add(slug);
      return next;
    });
  }, []);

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

  const value = useMemo(
    () => ({ open, explored, signedIn, show, toggle, setExplored, mine, addMine, hydrate }),
    [open, explored, signedIn, show, toggle, setExplored, mine, addMine, hydrate],
  );
  return <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>;
}

export function useReader(): ReaderState {
  const ctx = useContext(ReaderContext);
  if (!ctx) throw new Error("useReader must be used inside <ConceptReader>");
  return ctx;
}
