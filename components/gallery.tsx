"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import type { IdeaCardData } from "@/lib/types";
import { Deck, wrap } from "./deck";
import { ChevronLeftIcon, ChevronRightIcon, DeckIcon, GridIcon, PlusIcon } from "./icons";
import { IdeaTile } from "./idea-tile";
import { Segmented } from "./segmented";
import { BUTTON_PRIMARY, NUMBER } from "./ui";

type Filter = "all" | "trending" | "new" | "needs-feedback";
type View = "deck" | "grid";

const FILTERS: { id: Filter; label: string; empty: string }[] = [
  { id: "all", label: "All Ideas", empty: "" },
  {
    id: "trending",
    label: "Trending",
    empty: "Nothing is trending yet. Like or comment on an idea to get it started.",
  },
  { id: "new", label: "New This Week", empty: "No ideas were added in the last 7 days." },
  { id: "needs-feedback", label: "Needs Feedback", empty: "Every idea has at least one comment." },
];

const VIEWS = [
  { id: "deck", label: "Deck", icon: <DeckIcon width={14} height={14} /> },
  { id: "grid", label: "Grid", icon: <GridIcon width={14} height={14} /> },
] as const;

const MAX_DOTS = 12;

function applyFilter(ideas: IdeaCardData[], filter: Filter): IdeaCardData[] {
  switch (filter) {
    case "trending":
      // Most likes and comments first; ideas nobody has reacted to are left out.
      return ideas
        .filter((idea) => idea.likeCount + idea.commentCount > 0)
        .sort((a, b) => b.likeCount + b.commentCount - (a.likeCount + a.commentCount));
    case "new":
      return ideas.filter((idea) => idea.isNew);
    case "needs-feedback":
      return ideas.filter((idea) => idea.commentCount === 0);
    default:
      return ideas;
  }
}

export function Gallery({
  ideas,
  signedIn,
  canManage,
}: {
  ideas: IdeaCardData[];
  signedIn: boolean;
  canManage: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>("deck");
  // The deck position in the middle. The deck is a loop, so this keeps counting
  // past either end; `current` is the idea it has wrapped round to.
  const [active, setActive] = useState(0);
  // The cards rise into place when the filter or layout changes, but not on first load.
  const [changed, setChanged] = useState(false);

  const move = useCallback((cards: number) => setActive((position) => position + cards), []);

  if (ideas.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h2 className="text-lg font-semibold">No ideas yet</h2>
        <p className="mt-2 text-sm text-muted">
          Ideas appear here as soon as they are added in the admin panel.
        </p>
        {canManage && (
          <Link href="/admin/ideas/new" className={`${BUTTON_PRIMARY} mt-5`}>
            <PlusIcon />
            Add the first idea
          </Link>
        )}
      </div>
    );
  }

  const filters = FILTERS.map((item) => ({ ...item, ideas: applyFilter(ideas, item.id) }));
  const chosen = filters.find((item) => item.id === filter) ?? filters[0];
  const visible = chosen.ideas;
  const count = visible.length;
  const current = count > 0 ? wrap(active, count) : 0;

  function chooseFilter(next: Filter) {
    if (next === filter) return;
    setFilter(next);
    setActive(0); // each filter is its own deck, starting at its first card
    setChanged(true);
  }

  function chooseView(next: View) {
    if (next === view) return;
    setView(next);
    setChanged(true);
  }

  /** Brings an idea to the middle by the shorter way round the loop. */
  function goTo(index: number) {
    let cards = index - current;
    if (cards > count / 2) cards -= count;
    else if (cards < -count / 2) cards += count;
    move(cards);
  }

  return (
    <div className="pb-14">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 sm:px-6">
        {/* On a phone the filters are wider than the screen and scroll sideways. */}
        <div className="scrollbar-none -mx-4 flex w-[calc(100%+2rem)] overflow-x-auto px-4 py-1 sm:mx-0 sm:w-auto sm:px-0">
          <Segmented
            label="Filter ideas"
            tone="solid"
            value={filter}
            onChange={chooseFilter}
            options={filters.map((item) => ({
              id: item.id,
              label: item.label,
              count: item.ideas.length,
            }))}
          />
        </div>

        <div className="flex items-center gap-3">
          {view === "deck" && count > 1 && (
            <div className="hidden h-10 items-center gap-1 rounded-xl border border-line bg-surface p-1 text-sm sm:flex">
              <button
                type="button"
                aria-label="Previous idea"
                onClick={() => move(-1)}
                className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent-strong"
              >
                <ChevronLeftIcon width={14} height={14} />
              </button>
              <span aria-live="polite" className="px-1 text-muted">
                Idea <span className={`font-medium text-ink ${NUMBER}`}>{current + 1}</span> of{" "}
                <span className={NUMBER}>{count}</span>
              </span>
              <button
                type="button"
                aria-label="Next idea"
                onClick={() => move(1)}
                className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent-strong"
              >
                <ChevronRightIcon width={14} height={14} />
              </button>
            </div>
          )}

          <Segmented label="Layout" value={view} onChange={chooseView} options={VIEWS} />
        </div>
      </div>

      {count === 0 ? (
        <p className="mx-auto mt-16 max-w-md px-4 text-center text-sm text-muted">{chosen.empty}</p>
      ) : view === "grid" ? (
        <ul
          key={filter}
          className={`mx-auto mt-6 grid max-w-7xl gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 ${
            changed ? "deck-enter" : ""
          }`}
        >
          {visible.map((idea) => (
            <li key={idea.id}>
              <IdeaTile idea={idea} signedIn={signedIn} glass />
            </li>
          ))}
        </ul>
      ) : (
        <div key={filter} className={`mt-6 ${changed ? "deck-enter" : ""}`}>
          <Deck ideas={visible} signedIn={signedIn} active={active} onMove={move} />

          {count > 1 && count <= MAX_DOTS && (
            <div className="mt-7 flex justify-center gap-1.5">
              {visible.map((idea, index) => (
                <button
                  key={idea.id}
                  type="button"
                  aria-label={`Go to ${idea.name}`}
                  aria-current={index === current ? "true" : undefined}
                  onClick={() => goTo(index)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    index === current ? "w-6 bg-accent" : "w-1.5 bg-line-strong hover:bg-accent/50"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
