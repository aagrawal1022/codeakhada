"use client";

import { useEffect } from "react";
import type { MyDoubt } from "@/lib/server/doubt-queries";
import { useReader } from "./reader-context";

/** Pushes the learner's saved marks and own doubts into the reader once the server island has them. */
export function ExploredHydrator({ explored, mine, signedIn }: { explored: string[]; mine: MyDoubt[]; signedIn: boolean }) {
  const { hydrate } = useReader();
  useEffect(() => {
    hydrate(explored, signedIn, mine);
  }, [hydrate, explored, signedIn, mine]);
  return null;
}
