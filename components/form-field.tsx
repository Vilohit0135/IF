"use client";

import { useId, type ReactNode } from "react";
import { NUMBER } from "./ui";

/** What a field hands its control, so the label, the hint and any error belong to it. */
export type FieldA11y = { id: string; "aria-describedby"?: string; "aria-invalid": boolean };

/**
 * A labelled form field. The label holds only the field's name; the hint or
 * error underneath is tied to the control with aria-describedby. `used` and
 * `max` add a character count beside the label. `above` is a line shown between
 * the label and the control; `aboveId` names the part of it to read out with the control.
 */
export function Field({
  label,
  hint,
  error,
  required,
  used,
  max,
  above,
  aboveId,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  used?: number;
  max?: number;
  above?: ReactNode;
  aboveId?: string;
  className?: string;
  children: (a11y: FieldA11y) => ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  const describedBy = [above ? aboveId : null, note ? noteId : null].filter(Boolean).join(" ");

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
          {required && (
            <span aria-hidden="true" className="text-danger">
              {" "}
              *
            </span>
          )}
        </label>
        {used !== undefined && max !== undefined && (
          // For the eye only: the field's own limit already stops typing at the maximum.
          <span
            aria-hidden="true"
            className={`text-xs ${NUMBER} ${
              used >= max ? "text-danger" : used > max * 0.9 ? "text-ink" : "text-faint"
            }`}
          >
            {used}/{max}
          </span>
        )}
      </div>
      {above}
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": Boolean(error),
      })}
      {note && (
        <p
          id={noteId}
          role={error ? "alert" : undefined}
          className={`mt-1.5 text-xs ${error ? "text-danger" : "text-subtle"}`}
        >
          {note}
        </p>
      )}
    </div>
  );
}
