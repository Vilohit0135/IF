import Link from "next/link";
import { appPath, ideaPath } from "@/lib/paths";
import type { IdeaCardData } from "@/lib/types";
import { CommentForm } from "./comment-form";
import { CommentItem } from "./comment-item";
import { Cover } from "./cover";
import { ArrowUpRightIcon, CommentIcon } from "./icons";
import { LikeButton } from "./like-button";
import { SaveButton } from "./save-button";
import { ShareButton } from "./share-button";
import { BUTTON_PRIMARY, BUTTON_QUIET, NUMBER } from "./ui";

/**
 * The full card in the middle of the card deck: pitch, reactions and recent
 * feedback. Its layout follows its own width: once it is wide enough, the feedback
 * moves into a second column so the card stays short enough to see whole.
 */
export function IdeaCard({
  idea,
  signedIn,
  eagerCover,
  featured,
  withoutFeedback,
}: {
  idea: IdeaCardData;
  signedIn: boolean;
  eagerCover?: boolean;
  featured?: boolean;
  /** Leaves out the feedback panel. The admin form's preview uses this: an unsaved idea has none. */
  withoutFeedback?: boolean;
}) {
  const href = ideaPath(idea.alias);
  // The narrow layout has room for one comment; the older one shows in the wide layout only.
  const olderComments = idea.recentComments.length - 1;

  return (
    <article
      className={`@container overflow-hidden border ${
        featured
          ? "idea-glass rounded-3xl"
          : "rounded-2xl border-line-strong bg-surface shadow-xl shadow-ink/10"
      }`}
    >
      <div className={`relative ${featured ? "m-3 mb-0 @md:m-5 @md:mb-0" : ""}`}>
        {/* In the wide layout the picture is a little shallower, which keeps the card on one screen. */}
        <Cover
          alias={idea.alias}
          name={idea.name}
          coverUrl={idea.coverUrl}
          tags={idea.tags}
          eager={eagerCover}
          className={`@min-[40rem]:aspect-[5/2] ${
            featured ? "rounded-2xl ring-1 ring-white/70 shadow-lg shadow-ink/20" : ""
          }`}
        />
        {/* Saving sits on the picture: the row of buttons below has no room to spare on a phone. */}
        <SaveButton
          ideaId={idea.id}
          saved={idea.saved}
          signedIn={signedIn}
          nextPath="/"
          look="cover"
          className="absolute top-3 right-3"
        />
      </div>

      <div className={withoutFeedback ? "" : "grid @min-[40rem]:grid-cols-[minmax(25rem,3fr)_minmax(0,2fr)]"}>
        <div className="flex flex-col p-4 @md:p-5 @3xl:p-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-accent-soft font-semibold text-accent-strong"
            >
              {idea.name.trim().slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h2 className="text-lg font-semibold leading-tight tracking-tight">
                  <Link href={href} className="hover:text-accent-strong">
                    {idea.name}
                  </Link>
                </h2>
                {idea.audience && (
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-strong">
                    {idea.audience}
                  </span>
                )}
              </div>
              {idea.builtBy && (
                <p className="mt-0.5 truncate text-xs text-subtle">Built by {idea.builtBy}</p>
              )}
            </div>
          </div>

          <p className="mt-4 line-clamp-3 font-semibold leading-snug">{idea.pitch}</p>
          {idea.summary && <p className="mt-1.5 line-clamp-3 text-sm text-muted">{idea.summary}</p>}

          {/* On a phone-sized card the like shows as a heart and a number, so the whole row fits on one line. */}
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-5 @md:gap-2">
            <Link href={appPath(idea.alias)} className={BUTTON_PRIMARY}>
              Launch
              <ArrowUpRightIcon />
            </Link>
            <Link href={href} className={BUTTON_QUIET}>
              View details
            </Link>
            <LikeButton
              ideaId={idea.id}
              liked={idea.liked}
              count={idea.likeCount}
              signedIn={signedIn}
              nextPath="/"
              wordClassName="hidden @md:inline"
            />
            <ShareButton path={href} />
          </div>
        </div>

        {!withoutFeedback && (
          <section
            className={`flex flex-col border-t p-4 @md:p-5 @3xl:p-6 @min-[40rem]:border-t-0 @min-[40rem]:border-l ${
              featured ? "border-white/55" : "border-line bg-wash/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Recent feedback</h3>
              {/* The comment count doubles as the way to the full thread. */}
              <Link
                href={`${href}#comments`}
                aria-label={`${idea.commentCount} ${idea.commentCount === 1 ? "comment" : "comments"}. Read them all`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-subtle hover:text-accent-strong"
              >
                <CommentIcon width={14} height={14} />
                <span>
                  <span className={NUMBER}>{idea.commentCount}</span> total
                </span>
              </Link>
            </div>
            {idea.recentComments.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {idea.recentComments.map((comment, index) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    clamp
                    className={index < olderComments ? "hidden @min-[40rem]:flex" : undefined}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-subtle">No feedback yet. Be the first to comment.</p>
            )}
            <div className="mt-auto pt-3">
              <CommentForm ideaId={idea.id} signedIn={signedIn} nextPath="/" />
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
