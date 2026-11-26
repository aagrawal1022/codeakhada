"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClasses } from "./button";
import { Spinner } from "./spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface SubmitButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  variant?: Variant;
  size?: Size;
  /** Label while the form's Server Action runs. Defaults to the children. */
  pendingLabel?: ReactNode;
  /** Render as plain text instead of a button chrome (for inline "Archive" style links). */
  plain?: boolean;
}

/**
 * A submit button that shows a spinner while its parent <form action> is pending.
 * Must be rendered inside the form it submits (useFormStatus reads the nearest form).
 */
export function SubmitButton({
  variant = "primary",
  size = "md",
  pendingLabel,
  plain = false,
  className,
  children,
  disabled,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      className={plain ? className : buttonClasses(variant, size, className)}
      {...props}
    >
      {pending ? (
        <>
          <Spinner className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} />
          <span>{pendingLabel ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
