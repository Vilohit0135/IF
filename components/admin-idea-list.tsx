"use client";

import { useState } from "react";
import Link from "next/link";
import { scoreBand } from "@/lib/idea-rules";
import { ideaPath } from "@/lib/paths";
import type { IdeaAdminRow } from "@/lib/types";
import { Cover } from "./cover";
import { DeleteIdeaButton } from "./delete-idea-button";
import { ArrowUpRightIcon, CommentIcon, HeartIcon, PencilIcon, SearchIcon } from "./icons";
import { ScoreBadge } from "./score-badge";
import { BUTTON_QUIET, FIELD, ICON_BUTTON, NUMBER } from "./ui";

// One row layout for the column headings and every idea, so they line up.
// On a phone the counts and actions drop to a second line under the idea.
const ROW =
  "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 sm:px-5 md:grid-cols-[auto_minmax(0,1fr)_3.5rem_4.5rem_6rem_auto]";

/** The admin's list of ideas, with a search box, each idea's counts and its actions. */
export function AdminIdeaList({ ideas }: { ideas: IdeaAdminRow[] }) {
  const [query, setQuery] = useState("");

  // Every word typed has to appear somewhere in the name, pitch or alias.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown =
    words.length === 0
      ? ideas
      : ideas.filter((idea) => {
          const text = `${idea.name} ${idea.pitch} ${idea.alias}`.toLowerCase();
          return words.every((word) => text.includes(word));
        });

  return (
    <section
      aria-label="Ideas"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm shadow-ink/5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search ideas"
            placeholder="Search by name, pitch or alias"
            className={`${FIELD} h-9 pl-9`}
          />
        </div>
        <p aria-live="polite" className="text-sm text-subtle">
          {words.length > 0 && (
            <>
              <span className={`font-medium text-ink ${NUMBER}`}>{shown.length}</span> of{" "}
            </>
          )}
          <span className={words.length > 0 ? NUMBER : `font-medium text-ink ${NUMBER}`}>
            {ideas.length}
          </span>{" "}
          {ideas.length === 1 ? "idea" : "ideas"}
        </p>
      </div>

      {shown.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <p className="text-sm font-medium">No ideas match &ldquo;{query.trim()}&rdquo;</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-2 text-sm font-medium text-accent-strong hover:text-ink"
          >
            Clear the search
          </button>
        </div>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={`${ROW} hidden border-b border-line bg-wash/70 py-2 text-xs font-medium text-subtle md:grid`}
          >
            <span className="col-span-2">Idea</span>
            {/* The writing score: how well the idea's page reads. Not the idea score above. */}
            <span>Writing</span>
            <span>Likes</span>
            <span>Comments</span>
            {/* As wide as the three action buttons, so the columns above stay in line. */}
            <span className="w-[9.25rem] text-right">Actions</span>
          </div>

          <ul className="divide-y divide-line">
            {shown.map((idea) => {
              const edit = `/admin/ideas/${idea.id}`;
              const page = ideaPath(idea.alias);
              return (
                <li key={idea.id} className={`${ROW} py-3.5 transition-colors hover:bg-wash/60`}>
                  {/* The name beside it is the real link; this one makes the picture clickable too. */}
                  <Link
                    href={edit}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="block w-20 overflow-hidden rounded-lg border border-line sm:w-24"
                  >
                    <Cover alias={idea.alias} name={idea.name} coverUrl={idea.coverUrl} />
                  </Link>

                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      <Link href={edit} className="hover:text-accent-strong">
                        {idea.name}
                      </Link>
                    </p>
                    <p className="truncate text-sm text-muted">{idea.pitch}</p>
                    <Link
                      href={page}
                      className="mt-0.5 inline-block max-w-full truncate align-bottom font-mono text-xs text-subtle hover:text-accent-strong"
                    >
                      {page}
                    </Link>
                  </div>

                  {/* On a phone these two groups share a line; from tablet up they are the last three columns. */}
                  <div className="col-span-2 flex items-center justify-between gap-3 md:contents">
                    <div className="flex items-center gap-4 text-sm text-muted md:contents">
                      {/* How well the idea's text reads: the average of its scored fields. */}
                      <span
                        className="inline-flex items-center gap-1.5"
                        title={
                          idea.score === null
                            ? "Not scored yet. Open the idea and save it to get a score."
                            : "Overall writing score, out of 100"
                        }
                      >
                        <span className="text-xs text-subtle md:hidden">Writing</span>
                        {idea.score === null ? (
                          <span className="text-faint">
                            <span aria-hidden="true">–</span>
                            <span className="sr-only">Not scored yet</span>
                          </span>
                        ) : (
                          <span>
                            <ScoreBadge mark={idea.score} />
                            <span className="sr-only">
                              {" "}
                              out of 100, overall writing score, {scoreBand(idea.score)}
                            </span>
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <HeartIcon width={15} height={15} className="text-faint" />
                        <span className={NUMBER}>{idea.likeCount}</span>
                        <span className="sr-only">{idea.likeCount === 1 ? "like" : "likes"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CommentIcon width={15} height={15} className="text-faint" />
                        <span className={NUMBER}>{idea.commentCount}</span>
                        <span className="sr-only">
                          {idea.commentCount === 1 ? "comment" : "comments"}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Link
                        href={page}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View ${idea.name} in the gallery (opens in a new tab)`}
                        title="View in the gallery"
                        className={ICON_BUTTON}
                      >
                        <ArrowUpRightIcon />
                      </Link>
                      <Link
                        href={edit}
                        aria-label={`Edit ${idea.name}`}
                        className={`${BUTTON_QUIET} w-[4.25rem] px-0`}
                      >
                        <PencilIcon width={14} height={14} />
                        Edit
                      </Link>
                      <DeleteIdeaButton id={idea.id} name={idea.name} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
