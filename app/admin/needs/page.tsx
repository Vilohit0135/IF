import { Suspense } from "react";
import { AdminHeader } from "@/components/admin-header";
import { AdminOnly } from "@/components/admin-only";
import { ScoreIdeaButton } from "@/components/score-idea";
import { aiConfigured } from "@/lib/ai";
import { listUnmetNeeds } from "@/lib/ideas";

export default function NeedsPage() {
  return (
    <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-surface" />}>
      <AdminOnly>
        <AdminHeader
          back
          title="Unmet needs"
          description="Every search on the home page that found no idea, newest first."
        />
        <NeedList />
      </AdminOnly>
    </Suspense>
  );
}

async function NeedList() {
  const needs = await listUnmetNeeds();

  if (needs.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-12 text-center text-sm text-muted">
        Nothing yet. A search appears here when no idea in the gallery fits it.
      </p>
    );
  }

  const canScore = aiConfigured();
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-sm shadow-ink/5">
      {needs.map((need) => (
        <li key={need.id} className="px-4 py-3 sm:px-5">
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{need.query}</p>
          <p className="mt-1 text-xs text-subtle">
            {need.unclear && (
              <span
                title="The AI did not read this as a work task."
                className="mr-2 rounded-md bg-wash px-1.5 py-0.5 font-medium text-muted ring-1 ring-line"
              >
                Not a clear task
              </span>
            )}
            {need.author} · <span className="[overflow-wrap:anywhere]">{need.email}</span> ·{" "}
            {need.ago}
          </p>
          {/* Starts from the need: the dialog opens with this search as the problem to solve. */}
          {canScore && (
            <div className="mt-2">
              <ScoreIdeaButton problem={need.query} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
