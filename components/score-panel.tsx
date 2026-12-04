"use client";

import { useState } from "react";
import {
  SCORE_PARTS,
  SCORE_PART_LABELS,
  averageScore,
  scoreBand,
  type FieldScore,
  type ScoredField,
} from "@/lib/idea-rules";
import { ChartIcon } from "./icons";
import { ScoreBadge } from "./score-badge";
import { BandLegend, BandPill, Meter, bandLabel } from "./score-meter";
import { Segmented } from "./segmented";
import { NUMBER, SCORE_TEXT } from "./ui";

/** One scored field of the form: its name, and its marks when its text has them. */
export type ScoreRow = {
  field: ScoredField;
  label: string;
  /** The marks for the text as it stands. Null while there are none. */
  score: FieldScore | null;
  /** Why there are no marks, in a few words. */
  note: string;
};

const VIEWS = [
  { id: "summary", label: "Summary" },
  { id: "graph", label: "Graph", icon: <ChartIcon width={14} height={14} /> },
] as const;

/**
 * The idea's overall score, shown large at the top of the form, with two ways to
 * look behind it. "Summary" gives the average of each thing the writing is marked
 * on. "Graph" draws one bar per field, so the field that pulls the score down is
 * easy to spot; choosing a bar goes to that field.
 */
export function ScorePanel({
  rows,
  onJump,
}: {
  rows: ScoreRow[];
  onJump: (field: ScoredField) => void;
}) {
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("summary");

  const scores = rows.flatMap((row) => (row.score ? [row.score] : []));
  const overall = averageScore(scores);
  const band = overall === null ? null : scoreBand(overall);

  return (
    <section
      aria-label="Overall score"
      className="rounded-2xl border border-line bg-surface shadow-sm shadow-ink/5"
    >
      {/* From tablet width up the view switch stays at the right; on a phone it drops below. */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-5 sm:flex-nowrap sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <p
            className={`text-5xl leading-none font-semibold ${NUMBER} ${band ? SCORE_TEXT[band] : "text-faint"}`}
          >
            {overall ?? "–"}
            <span className="sr-only">{overall === null ? "No score yet" : " out of 100"}</span>
          </p>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold tracking-tight">
              Overall score
              {overall !== null && <BandPill mark={overall} />}
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {scores.length === 0
                ? "Out of 100. It appears once a field has been scored."
                : `Out of 100: the average of ${scores.length} scored ${
                    scores.length === 1 ? "field" : "fields"
                  }. It is saved with the idea.`}
            </p>
          </div>
        </div>
        <Segmented label="Show the scores as" value={view} onChange={setView} options={VIEWS} />
      </div>

      <div className="border-t border-line px-5 py-5 sm:px-6">
        {view === "summary" ? (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SCORE_PARTS.map((part) => {
              // What the idea's writing gets for this part, taken across its scored fields.
              const mark =
                scores.length === 0
                  ? null
                  : Math.round(scores.reduce((sum, score) => sum + score[part], 0) / scores.length);
              return (
                <div key={part} className="rounded-xl border border-line p-3.5">
                  <dt className="text-xs font-medium text-subtle">{SCORE_PART_LABELS[part]}</dt>
                  <dd className="mt-1.5">
                    <span
                      className={`block text-2xl leading-none font-semibold ${NUMBER} ${
                        mark === null ? "text-faint" : SCORE_TEXT[scoreBand(mark)]
                      }`}
                    >
                      {mark ?? "–"}
                    </span>
                    <span className="mt-2.5 block">
                      <Meter mark={mark} />
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <ul>
            {rows.map((row) => (
              <li key={row.field}>
                {/* The whole row is the target, not just the bar, and it says everything the hover card does. */}
                <button
                  type="button"
                  onClick={() => onJump(row.field)}
                  aria-label={
                    row.score
                      ? `${row.label}: ${row.score.overall} out of 100, ${bandLabel(row.score.overall)}. ${SCORE_PARTS.map(
                          (part) => `${SCORE_PART_LABELS[part]} ${row.score?.[part]}`,
                        ).join(", ")}. Go to this field.`
                      : `${row.label}: ${row.note}. Go to this field.`
                  }
                  className="group relative grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-wash sm:grid-cols-[9rem_minmax(0,1fr)_2rem]"
                >
                  <span className={`truncate font-medium ${row.score ? "" : "text-subtle"}`}>
                    {row.label}
                  </span>
                  {/* On a narrow screen the bar drops under the name and its figure. */}
                  <span className="order-last col-span-2 sm:order-none sm:col-span-1">
                    {row.score ? (
                      <Meter mark={row.score.overall} />
                    ) : (
                      <span className="block text-xs text-faint">{row.note}</span>
                    )}
                  </span>
                  <span className="text-right text-xs">
                    {row.score ? (
                      <ScoreBadge mark={row.score.overall} />
                    ) : (
                      <span className="text-faint">–</span>
                    )}
                  </span>

                  {row.score && (
                    <span className="pointer-events-none absolute right-2 bottom-full z-10 hidden w-max max-w-[calc(100%-1rem)] flex-wrap gap-x-3 gap-y-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-subtle shadow-lg shadow-ink/10 group-hover:flex group-focus-visible:flex">
                      {SCORE_PARTS.map((part) => (
                        <span key={part}>
                          <span className={`font-semibold text-ink ${NUMBER}`}>{row.score?.[part]}</span>{" "}
                          {SCORE_PART_LABELS[part]}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* What the colours mean. The number beside every bar says the same thing without colour. */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-subtle">
          <BandLegend />
          <p>
            {view === "summary"
              ? "Each figure is the average across the scored fields."
              : "Choose a bar to go to its field."}
          </p>
        </div>
      </div>
    </section>
  );
}
