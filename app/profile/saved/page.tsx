import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { BookmarkIcon } from "@/components/icons";
import { IdeaTile } from "@/components/idea-tile";
import { ProfileHeader } from "@/components/profile-ui";
import { BUTTON_PRIMARY, NUMBER } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { getSavedIdeas } from "@/lib/ideas";

export const metadata: Metadata = { title: "Saved ideas · Idea Factory" };

export default function SavedIdeasPage() {
  return (
    <>
      <ProfileHeader
        title="Saved ideas"
        description="Ideas you saved to come back to. Only you can see this list."
      />
      <Suspense fallback={<SavedSkeleton />}>
        <SavedIdeas />
      </Suspense>
    </>
  );
}

async function SavedIdeas() {
  const viewer = await requireViewer("/profile/saved");
  const ideas = await getSavedIdeas(viewer.id);

  if (ideas.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-line">
          <BookmarkIcon width={22} height={22} />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">Nothing saved yet</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
          Press Save on an idea&apos;s card or on its page, and it will be waiting for you here.
        </p>
        <Link href="/" className={`${BUTTON_PRIMARY} mt-5`}>
          Browse ideas
        </Link>
      </div>
    );
  }

  return (
    // The tiles go two to a row once this column, not the window, is wide enough for them.
    <div className="@container">
      <p className="mb-3 text-sm text-muted">
        <span className={`font-medium text-ink ${NUMBER}`}>{ideas.length}</span>{" "}
        {ideas.length === 1 ? "idea" : "ideas"}, most recently saved first
      </p>
      <ul className="grid gap-5 @xl:grid-cols-2">
        {ideas.map((idea) => (
          <li key={idea.id}>
            <IdeaTile idea={idea} signedIn nextPath="/profile/saved" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Two tiles' outlines while the list loads. */
function SavedSkeleton() {
  return (
    <div aria-hidden="true" className="@container animate-pulse">
      <div className="grid gap-5 @xl:grid-cols-2">
        <div className="h-72 rounded-2xl bg-surface" />
        <div className="h-72 rounded-2xl bg-surface @max-xl:hidden" />
      </div>
    </div>
  );
}
