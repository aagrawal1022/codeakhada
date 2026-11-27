"use client";

import { useEffect } from "react";
import { useReader } from "./reader-context";

/** Pushes the learner's saved marks into the reader once the server island has them. */
export function ExploredHydrator({ explored, signedIn }: { explored: string[]; signedIn: boolean }) {
  const { hydrate } = useReader();
  useEffect(() => {
    hydrate(explored, signedIn);
  }, [hydrate, explored, signedIn]);
  return null;
}
