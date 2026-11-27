"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useReader } from "./reader-context";
import { readTrail, writeTrail } from "./trail-store";

interface TrailLinkProps {
  href: string;
  /** Where the learner is now, pushed onto the trail when the link leaves this concept. */
  from: { conceptSlug: string; conceptTitle: string; doubtSlug: string; question: string };
  className?: string;
  children: ReactNode;
}

/**
 * A "keep going" link from a doubt answer. Same-concept links just open the target doubt.
 * Links to another concept record "Concept → Doubt" so the destination can show the trail back.
 */
export function TrailLink({ href, from, className, children }: TrailLinkProps) {
  const { show } = useReader();
  const [targetPath, hash] = href.split("#");
  const fromPath = `/concepts/${from.conceptSlug}`;

  const onClick = () => {
    if (targetPath === fromPath) {
      if (hash?.startsWith("doubt-")) show(hash.slice("doubt-".length));
      return;
    }
    const existing = readTrail();
    const steps = existing && existing.to === fromPath ? [...existing.steps] : [];
    steps.push({ label: from.conceptTitle, href: fromPath });
    steps.push({ label: from.question, href: `${fromPath}#doubt-${from.doubtSlug}` });
    writeTrail({ steps, to: targetPath });
  };

  return (
    <Link href={href} onClick={onClick} className={className}>
      {children}
    </Link>
  );
}
