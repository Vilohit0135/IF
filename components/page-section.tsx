import type { ReactNode } from "react";

/** One section of an idea's page: a card with a small heading. */
export function PageSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-accent-strong">{title}</h2>
      {children}
    </section>
  );
}
