import Link from "next/link";
import { appPath, ideaPath } from "@/lib/paths";
import type { IdeaCardData } from "@/lib/types";
import { Cover } from "./cover";
import { ArrowUpRightIcon, BookmarkIcon, CommentIcon, HeartIcon } from "./icons";
import { LikeButton } from "./like-button";
import { SaveButton } from "./save-button";
import { NUMBER, PILL } from "./ui";

type IdeaTileProps = {
  idea: IdeaCardData;
  signedIn?: boolean;
  /** Where to return after signing in. Defaults to the gallery. */
  nextPath?: string;
  glass?: boolean;
  /**
   * A picture of the tile with nothing to click in it. The card deck uses this for
   * the cards waiting at the sides, where the whole card is one click target.
   */
  preview?: boolean;
};

/** The compact card: cover, name, pitch and counts. Used in the grid and at the sides of the deck. */
export function IdeaTile({ idea, signedIn = false, nextPath = "/", glass, preview }: IdeaTileProps) {
  const href = ideaPath(idea.alias);
  const coverClass = glass ? "rounded-xl ring-1 ring-white/60 shadow-md shadow-ink/15" : "";

  if (preview) {
    return (
      <article className="idea-glass overflow-hidden rounded-2xl border">
        <div className="m-2 mb-0">
          <Cover alias={idea.alias} name={idea.name} coverUrl={idea.coverUrl} className={coverClass} />
        </div>
        <div className="p-3.5">
          <h2 className="truncate text-sm font-semibold leading-tight">{idea.name}</h2>
          <p className="mt-1 line-clamp-2 min-h-[2lh] text-xs text-muted">{idea.pitch}</p>
          <p className={`mt-2.5 flex items-center gap-3 text-xs text-subtle ${NUMBER}`}>
            <span className="inline-flex items-center gap-1">
              <HeartIcon width={13} height={13} filled={idea.liked} />
              {idea.likeCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <CommentIcon width={13} height={13} />
              {idea.commentCount}
            </span>
            {idea.saved && (
              <BookmarkIcon width={13} height={13} filled className="ml-auto text-accent-strong" />
            )}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className={`flex h-full flex-col overflow-hidden rounded-2xl border transition duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
      glass ? "idea-glass" : "border-line bg-surface shadow-sm shadow-ink/5 hover:shadow-lg hover:shadow-ink/10"
    }`}>
      <div className={`relative ${glass ? "m-3 mb-0" : ""}`}>
        {/* The name below is the real link; this one just makes the picture clickable. */}
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
          <Cover alias={idea.alias} name={idea.name} coverUrl={idea.coverUrl} tags={idea.tags} className={coverClass} />
        </Link>
        <SaveButton
          ideaId={idea.id}
          saved={idea.saved}
          signedIn={signedIn}
          nextPath={nextPath}
          look="cover"
          compact
          className="absolute top-2.5 right-2.5"
        />
      </div>
      <div className={`flex flex-1 flex-col p-4 sm:p-5 ${glass ? "" : "border-t border-line"}`}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="font-semibold leading-tight">
            <Link href={href} className="hover:underline hover:underline-offset-4">
              {idea.name}
            </Link>
          </h2>
          {idea.audience && (
            <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] font-medium text-muted">
              {idea.audience}
            </span>
          )}
        </div>
        <p className="mt-1.5 line-clamp-2 text-sm text-muted">{idea.pitch}</p>
        <div className="mt-auto flex items-center gap-2 pt-4">
          <LikeButton
            ideaId={idea.id}
            liked={idea.liked}
            count={idea.likeCount}
            signedIn={signedIn}
            nextPath={nextPath}
            compact
          />
          <Link
            href={`${href}#comments`}
            aria-label={`${idea.commentCount} ${idea.commentCount === 1 ? "comment" : "comments"}`}
            className={PILL}
          >
            <CommentIcon />
            <span className={NUMBER}>{idea.commentCount}</span>
          </Link>
          {/* The picture and the name open the details; this opens the app itself. */}
          <Link
            href={appPath(idea.alias)}
            className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-accent-strong hover:text-ink"
          >
            Launch
            <ArrowUpRightIcon />
          </Link>
        </div>
      </div>
    </article>
  );
}
