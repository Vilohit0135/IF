import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminOnly } from "@/components/admin-only";
import { CandidateList } from "@/components/candidate-list";
import { ChartIcon } from "@/components/icons";
import { ProfileHeader } from "@/components/profile-ui";
import { ScoreIdeaButton } from "@/components/score-idea";
import { aiConfigured } from "@/lib/ai";
import { listCandidates } from "@/lib/candidates";

export const metadata: Metadata = { title: "Scored ideas · Idea Factory" };

// Scoring an idea is an admin's job, so the whole section, its header included, is
// for admins only. Anyone else who opens the address gets the "Admins only" notice.
export default function ScoredIdeasPage() {
  return (
    <Suspense fallback={<ScoredSkeleton />}>
      <AdminOnly next="/profile/scored">
        <ScoredIdeas />
      </AdminOnly>
    </Suspense>
  );
}

async function ScoredIdeas() {
  const candidates = await listCandidates();
  // Scoring needs the AI, so the button is there only when it is set up.
  const canScore = aiConfigured();

  return (
    <>
      <ProfileHeader
        title="Scored ideas"
        description="Ideas weighed before building, seen by every admin."
      >
        {canScore && <ScoreIdeaButton />}
      </ProfileHeader>

      {candidates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-line">
            <ChartIcon width={22} height={22} />
          </span>
          <h2 className="mt-4 text-lg font-semibold tracking-tight">Nothing scored yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            {canScore
              ? "Press Score your idea to find out whether an idea is worth building. Each result is kept here."
              : "Scoring is off because the AI isn't set up. Once it is, each scored idea is kept here."}
          </p>
        </div>
      ) : (
        <CandidateList candidates={candidates} />
      )}
    </>
  );
}

/** The header's and the list's outlines while the session and the scored ideas load. */
function ScoredSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="mb-5 space-y-2">
        <div className="h-8 w-44 rounded-lg bg-line" />
        <div className="h-4 w-72 max-w-full rounded bg-accent-soft" />
      </div>
      <div className="h-72 rounded-2xl bg-surface" />
    </div>
  );
}
