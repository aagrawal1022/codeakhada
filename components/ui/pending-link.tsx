"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { buttonClasses } from "./button";
import { Spinner } from "./spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

function LinkSpinner({ size }: { size?: Size }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <Spinner className={size === "lg" ? "h-5 w-5" : "h-3.5 w-3.5"} />;
}

/**
 * A Link that shows a spinner while the navigation it started is still loading.
 * Used for every in-app link whose target renders request-time data.
 */
export function PendingLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <LinkSpinner />
    </Link>
  );
}

interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, "className"> {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

/** PendingLink styled as a button. */
export function ButtonLink({ variant = "primary", size = "md", className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {children}
      <LinkSpinner size={size} />
    </Link>
  );
}
