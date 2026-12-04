import type { ReactNode } from "react";

// The buttons in a profile page's top right corner. On a phone they are a row of
// their own above the title, still on the right.
const HEADER_ACTIONS =
  "ml-auto flex flex-wrap items-center justify-end gap-2 max-sm:order-first max-sm:w-full";

/**
 * The top of a profile page: which section this is and what it is for. In its top
 * right corner sits the section's own action (passed as children), when it has one.
 */
export function ProfileHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      {/* Starts narrow and takes the room the buttons leave, so they stay beside the title. */}
      <div className="min-w-0 flex-1 basis-64">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      {children ? <div className={HEADER_ACTIONS}>{children}</div> : null}
    </header>
  );
}

/** A titled card on a profile page. */
export function ProfilePanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface shadow-sm shadow-ink/5">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="font-semibold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

/** Stands in for a profile page's cards while the session and its data load. */
export function ProfileSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-5">
      <div className="h-60 rounded-2xl bg-surface" />
      <div className="h-32 rounded-2xl bg-surface" />
    </div>
  );
}

/** A date as the profile writes it: "Dec 1, 2026". */
export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
