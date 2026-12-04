import { Suspense, type CSSProperties } from "react";
import { Gallery } from "@/components/gallery";
import { IdeaFinder } from "@/components/idea-finder";
import { NUMBER } from "@/components/ui";
import { aiConfigured } from "@/lib/ai";
import { getViewer } from "@/lib/auth";
import { getGallery } from "@/lib/ideas";
import type { IdeaCardData } from "@/lib/types";

export default function HomePage() {
  return (
    <div className="spotlight gallery-spotlight">
      <div className="mx-auto max-w-3xl px-4 pt-8 text-center sm:px-6 sm:pt-12">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-[2.75rem] sm:leading-[1.1]">
          Explore our ideas
        </h1>
        <p className="mx-auto mt-2.5 max-w-xl text-pretty text-muted sm:text-lg">
          Try a tool, like the ones that help, and tell us what to improve.
        </p>
      </div>
      {/* Counts and the viewer's own likes are read fresh on every visit. */}
      <Suspense fallback={<GallerySkeleton />}>
        <GalleryLoader />
      </Suspense>
    </div>
  );
}

async function GalleryLoader() {
  const viewer = await getViewer();
  const ideas = await getGallery(viewer?.id ?? null);
  return (
    <>
      <Stats ideas={ideas} />
      {ideas.length > 0 && aiConfigured() && <IdeaFinder signedIn={viewer !== null} />}
      <Gallery ideas={ideas} signedIn={viewer !== null} canManage={viewer?.isAdmin ?? false} />
    </>
  );
}

/** The gallery's totals in one line under the heading. */
function Stats({ ideas }: { ideas: IdeaCardData[] }) {
  const likes = ideas.reduce((sum, idea) => sum + idea.likeCount, 0);
  const comments = ideas.reduce((sum, idea) => sum + idea.commentCount, 0);
  const stats = [
    { value: ideas.length, label: ideas.length === 1 ? "idea" : "ideas" },
    { value: likes, label: likes === 1 ? "like" : "likes" },
    { value: comments, label: comments === 1 ? "comment" : "comments" },
  ];

  return (
    <dl className="mt-4 mb-7 flex h-6 items-center justify-center gap-x-3 text-sm text-muted sm:mb-8">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          className={`flex items-baseline gap-1.5 ${
            index > 0 ? "before:mr-1.5 before:text-faint before:content-['·']" : ""
          }`}
        >
          {/* The figure is read before its label, as it is written. */}
          <dt className="order-last">{stat.label}</dt>
          <dd className={`font-semibold text-ink ${NUMBER}`}>{stat.value.toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Stands in for the totals, the toolbar and the deck while the ideas load, in the same places. */
function GallerySkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse pb-14">
      <div className="mx-auto mt-4 mb-7 h-6 w-64 max-w-[70%] rounded-full bg-line/70 sm:mb-8" />
      {/* The search box and the line under it. */}
      {aiConfigured() && (
        <div className="mx-auto mb-7 max-w-2xl px-4 pb-6 sm:mb-8 sm:px-6">
          <div className="h-[3.375rem] rounded-2xl bg-surface" />
        </div>
      )}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-1 sm:px-6">
        <div className="h-10 w-80 max-w-[70%] rounded-xl bg-surface" />
        <div className="h-10 w-36 rounded-xl bg-surface max-sm:hidden" />
      </div>
      <div className="deck mt-6">
        {[-1, 1, 0].map((offset) => (
          <div
            key={offset}
            className="deck-slot"
            style={{ "--i": offset, "--zi": offset === 0 ? 2 : 1 } as CSSProperties}
          >
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="aspect-[2/1] bg-line" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-1/2 rounded bg-accent-soft" />
                <div className="h-4 w-full rounded bg-accent-soft" />
                <div className="h-4 w-2/3 rounded bg-accent-soft" />
                {/* Only the middle card is tall; the side ones are the compact size. */}
                {offset === 0 && <div className="h-28 rounded-lg bg-accent-soft" />}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
