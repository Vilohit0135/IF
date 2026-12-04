"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** A submit button that says so while its form's action is running, and can't be pressed twice. */
export function FormButton({
  busyLabel,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  busyLabel: string;
  className: string;
  children: ReactNode;
  /** A fuller name, for when several buttons on a page read the same. */
  "aria-label"?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-label={ariaLabel} className={className}>
      {pending ? busyLabel : children}
    </button>
  );
}
