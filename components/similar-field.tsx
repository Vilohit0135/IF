"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SIMILAR_LIMITS, readSimilar, type SimilarSolution } from "@/lib/idea-rules";
import type { EdgeDraft, IdeaBrief } from "@/lib/types";
import { CloseIcon, PlusIcon, SearchIcon } from "./icons";
import { BUTTON_INLINE, FIELD, ICON_BUTTON } from "./ui";

/** A similar solution as the form holds it. `key` only tells the rows apart while they are edited. */
export type SimilarRow = SimilarSolution & { key: string };

/** The rows as they are saved: every row that has anything in it, without its key. */
export function similarValue(rows: SimilarRow[]): string {
  return JSON.stringify(rows.map(({ name, offers, url }) => ({ name, offers, url })));
}

type MarketRequest =
  | { action: "search"; idea: IdeaBrief }
  | { action: "draft"; idea: IdeaBrief; similar: SimilarSolution[] };

/**
 * Asks the server to search the web for similar solutions, or to draft "Where we go
 * further". Throws with a message the form can show.
 */
export async function askMarket(
  body: Extract<MarketRequest, { action: "search" }>,
  signal?: AbortSignal,
): Promise<{ solutions: SimilarSolution[] }>;
export async function askMarket(
  body: Extract<MarketRequest, { action: "draft" }>,
  signal?: AbortSignal,
): Promise<EdgeDraft>;
export async function askMarket(body: MarketRequest, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch("/admin/market", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const answer = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok || !answer) throw new Error(answer?.error ?? "That didn't work. Try again.");
  return answer;
}

type SimilarFieldProps = {
  rows: SimilarRow[];
  onRows: (rows: SimilarRow[]) => void;
  /** Whether the list is settled: the web has been searched, or an admin has changed it by hand. */
  searched: boolean;
  onSearched: () => void;
  /** The idea as the form has it right now, for the search to go on. */
  brief: () => IdeaBrief;
  error?: string;
  /** False while the AI isn't set up; the list can then only be written by hand. */
  assist: boolean;
  /** True while the form is being saved. */
  paused: boolean;
};

/**
 * The idea form's list of similar solutions: companies and products that already
 * offer something like the idea. A button fills it from a web search; every row can
 * be edited or removed, and rows can be added by hand.
 */
export function SimilarField({
  rows,
  onRows,
  searched,
  onSearched,
  brief,
  error,
  assist,
  paused,
}: SimilarFieldProps) {
  const labelId = useId();
  const [searching, setSearching] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The last search ran and named nothing. Said once, until the list changes again.
  const [foundNothing, setFoundNothing] = useState(false);
  // What the last search replaced, so a search that made the list worse can be taken back.
  const [replaced, setReplaced] = useState<SimilarRow[] | null>(null);
  const request = useRef<AbortController | null>(null);

  // A search still on its way when the form is left is called off.
  useEffect(() => () => request.current?.abort(), []);

  async function search() {
    const controller = new AbortController();
    request.current = controller;
    setSearching(true);
    setProblem(null);
    try {
      const answer = await askMarket({ action: "search", idea: brief() }, controller.signal);
      const found = readSimilar(answer.solutions);
      const stamp = Date.now();
      setReplaced(rows.length > 0 ? rows : null);
      setFoundNothing(found.length === 0);
      onRows(found.map((solution, index) => ({ ...solution, key: `found-${stamp}-${index}` })));
      onSearched();
    } catch (failure) {
      if (!controller.signal.aborted) {
        setProblem(failure instanceof Error ? failure.message : "The search didn't work. Try again.");
      }
    } finally {
      setSearching(false);
    }
  }

  /**
   * A change made by hand leaves nothing for "Undo" to put back, and settles the list.
   * An empty row that was only just added doesn't settle anything yet.
   */
  function edit(next: SimilarRow[], settles = true) {
    setReplaced(null);
    setFoundNothing(false);
    onRows(next);
    if (settles) onSearched();
  }

  function change(key: string, part: keyof SimilarSolution, value: string) {
    edit(rows.map((row) => (row.key === key ? { ...row, [part]: value } : row)));
  }

  const full = rows.length >= SIMILAR_LIMITS.count;

  return (
    <div className="sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p id={labelId} className="text-sm font-medium">
          Similar solutions
        </p>
        <span className="flex items-center">
          {replaced && !searching && (
            <button
              type="button"
              onClick={() => {
                onRows(replaced);
                setReplaced(null);
                setFoundNothing(false);
              }}
              className={BUTTON_INLINE}
            >
              Undo
            </button>
          )}
          {assist && (
            <button
              type="button"
              onClick={search}
              disabled={searching || paused}
              className={BUTTON_INLINE}
            >
              <SearchIcon
                width={13}
                height={13}
                className={searching ? "animate-pulse motion-reduce:animate-none" : undefined}
              />
              {searching ? "Searching the web…" : searched ? "Search again" : "Search the web"}
            </button>
          )}
        </span>
      </div>
      <p className="mt-1 text-xs text-subtle">
        Companies and products that already offer something like this. The page lists them under
        &ldquo;Who else does this&rdquo;, each with a link to the page that says so.
        {assist && rows.length > 0 && " Searching again replaces the list."}
      </p>

      {(error || problem) && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error ?? problem}
        </p>
      )}

      {rows.length > 0 && (
        <ul aria-labelledby={labelId} className="mt-3 space-y-2">
          {rows.map((row, index) => (
            <li
              key={row.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-line bg-wash/60 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]"
            >
              {/* On a phone the name shares its line with the remove button and the link
                  goes below. On a wider screen it is name, link, remove; the order is set
                  here because the button comes second in the page, right after the name
                  it removes. */}
              <input
                aria-label={`Similar solution ${index + 1}: company or product`}
                maxLength={SIMILAR_LIMITS.name}
                value={row.name}
                onChange={(event) => change(row.key, "name", event.target.value)}
                placeholder="Company or product"
                aria-invalid={error && !row.name.trim() ? true : undefined}
                className={`${FIELD} font-medium aria-invalid:border-danger/60 sm:order-1`}
              />
              <button
                type="button"
                onClick={() => edit(rows.filter((other) => other.key !== row.key))}
                aria-label={`Remove ${row.name.trim() || `similar solution ${index + 1}`}`}
                title="Remove"
                className={`${ICON_BUTTON} sm:order-3`}
              >
                <CloseIcon />
              </button>
              <input
                aria-label={`Similar solution ${index + 1}: link to the page that says so`}
                maxLength={SIMILAR_LIMITS.url}
                value={row.url}
                onChange={(event) => change(row.key, "url", event.target.value)}
                placeholder="https://… the page that says so"
                inputMode="url"
                autoComplete="off"
                className={`${FIELD} col-span-2 font-mono text-xs sm:order-2 sm:col-span-1`}
              />
              {/* As tall as its sentence, so the whole of it can be read without scrolling inside
                  the field. A browser that can't size a field to its text shows two lines. */}
              <textarea
                aria-label={`Similar solution ${index + 1}: what it offers`}
                maxLength={SIMILAR_LIMITS.offers}
                rows={2}
                value={row.offers}
                onChange={(event) => change(row.key, "offers", event.target.value)}
                placeholder="What it offers that is like this idea, in one sentence"
                className={`${FIELD} col-span-2 field-sizing-content min-h-[3.75rem] resize-none sm:order-4 sm:col-span-3`}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p role="status" className="text-xs text-subtle">
          {searching
            ? "Searching the web and reading what comes back. This can take up to a minute."
            : rows.length > 0
              ? assist
                ? "Check each one before you save: a search can get a company wrong."
                : ""
              : foundNothing
                ? "The search found nothing similar, so the page leaves this section out."
                : searched
                  ? "None listed, so the page leaves this section out."
                  : assist
                    ? "Not searched yet. If you save without searching, the idea's page searches the first time someone opens it."
                    : "None listed yet."}
        </p>
        <button
          type="button"
          onClick={() =>
            edit([...rows, { name: "", offers: "", url: "", key: `added-${Date.now()}` }], false)
          }
          disabled={full || searching || paused}
          title={full ? `At most ${SIMILAR_LIMITS.count} can be listed` : undefined}
          className={`${BUTTON_INLINE} ml-auto`}
        >
          <PlusIcon width={13} height={13} />
          Add one by hand
        </button>
      </div>
    </div>
  );
}
