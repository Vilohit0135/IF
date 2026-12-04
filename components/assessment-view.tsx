import type { ReactNode } from "react";
import Link from "next/link";
import { IDEA_SCORE_PARTS, IDEA_SCORE_PART_LABELS } from "@/lib/candidate-rules";
import { scoreBand } from "@/lib/idea-rules";
import { ideaPath } from "@/lib/paths";
import type { Candidate } from "@/lib/types";
import { ArrowUpRightIcon } from "./icons";
import { ScoreBadge } from "./score-badge";
import { BandLegend, BandPill, Meter } from "./score-meter";
import { NUMBER, SCORE_TEXT } from "./ui";

/** A block of the result with a small heading, in the style of the idea page's sections. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="text-xs font-semibold tracking-wider text-accent-strong uppercase">{title}</h3>
      {children}
    </section>
  );
}

function hostOf(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : url;
}

/**
 * What came back from scoring an idea: the idea score, the four parts it is the
 * average of with the evidence behind each, who it would help, how to make it
 * stronger, and the evidence itself (colleagues who searched, pages on the web, ideas
 * already in the gallery).
 */
export function AssessmentView({ candidate }: { candidate: Candidate }) {
  const { assessment, input } = candidate;
  const marked = IDEA_SCORE_PARTS.filter((part) => assessment.parts[part].score !== null).length;
  const answers = [
    ["Who has the problem", input.audience],
    ["How often it comes up", input.frequency],
    ["How it is handled today", input.today],
  ].filter(([, answer]) => answer);

  return (
    <div>
      <div className="flex items-center gap-4">
        <p
          className={`text-5xl leading-none font-semibold ${NUMBER} ${
            assessment.score === null ? "text-faint" : SCORE_TEXT[scoreBand(assessment.score)]
          }`}
        >
          {assessment.score ?? "–"}
          <span className="sr-only">
            {assessment.score === null ? "No score" : " out of 100"}
          </span>
        </p>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold tracking-tight">
            Idea score
            {assessment.score !== null && <BandPill mark={assessment.score} />}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {marked === 0
              ? "There was nothing to mark this idea on yet."
              : `Out of 100: the average of the ${marked} ${marked === 1 ? "part" : "parts"} below that could be marked.`}
          </p>
        </div>
      </div>

      {/* One bar per part, each with what it stands on. A part with no evidence has no bar and says why. */}
      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {IDEA_SCORE_PARTS.map((part) => {
          const { score, reason } = assessment.parts[part];
          return (
            <li key={part} className="px-4 py-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_2rem]">
                <span className="font-medium">{IDEA_SCORE_PART_LABELS[part]}</span>
                <span className="order-last col-span-2 sm:order-none sm:col-span-1">
                  {score === null ? (
                    <span className="block text-xs text-faint">Not marked</span>
                  ) : (
                    <Meter mark={score} />
                  )}
                </span>
                <span className="text-right text-xs">
                  {score === null ? <span className="text-faint">–</span> : <ScoreBadge mark={score} />}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-muted">{reason}</p>
            </li>
          );
        })}
      </ul>
      <BandLegend className="mt-3" />

      {assessment.audience && (
        <Block title="Who it would help">
          <p className="mt-2 text-sm text-ink/80">{assessment.audience}</p>
        </Block>
      )}

      {assessment.improvements.length > 0 && (
        <Block title="How to make it stronger">
          <ol className="mt-2.5 space-y-2.5">
            {assessment.improvements.map((improvement, index) => (
              <li key={index} className="flex gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className={`grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-strong ring-1 ring-line ${NUMBER}`}
                >
                  {index + 1}
                </span>
                <span className="text-ink/80">{improvement}</span>
              </li>
            ))}
          </ol>
        </Block>
      )}

      <Block title={`Colleagues who searched for this (${assessment.searchers.length})`}>
        {assessment.searchers.length === 0 ? (
          <p className="mt-2 text-sm text-subtle">
            No one has searched the gallery for this problem yet.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {assessment.searchers.map((searcher, index) => (
              <li key={index} className="rounded-xl bg-wash px-4 py-2.5 text-sm">
                <p className="text-ink/80 [overflow-wrap:anywhere]">{searcher.query}</p>
                <p className="mt-0.5 text-xs text-subtle">
                  {searcher.name} · {searcher.ago}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title={`Evidence on the web (${assessment.sources.length})`}>
        {assessment.sources.length === 0 ? (
          <p className="mt-2 text-sm text-subtle">
            {assessment.web === "skipped"
              ? "The web wasn't searched for this one."
              : assessment.web === "failed"
                ? "The web search didn't work this time. Score the idea again to retry."
                : "The searches found no page that shows this problem."}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {assessment.sources.map((source) => (
              <li key={source.url} className="rounded-xl border border-line px-4 py-2.5 text-sm">
                {/* A page someone else wrote: opened in a new tab, and not vouched for. */}
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-medium text-accent-strong hover:text-ink [overflow-wrap:anywhere]"
                >
                  {source.title}
                  <ArrowUpRightIcon width={13} height={13} className="ml-1 inline align-[-1px]" />
                </a>
                <p className="mt-0.5 text-ink/80">{source.shows}</p>
                <p className="mt-0.5 text-xs text-subtle">{hostOf(source.url)}</p>
              </li>
            ))}
          </ul>
        )}
      </Block>

      {assessment.overlaps.length > 0 && (
        <Block title="Already in the gallery">
          <ul className="mt-2 space-y-2">
            {assessment.overlaps.map((overlap) => (
              <li key={overlap.id} className="rounded-xl border border-line px-4 py-2.5 text-sm">
                <Link
                  href={ideaPath(overlap.alias)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent-strong hover:text-ink"
                >
                  {overlap.name}
                  <ArrowUpRightIcon width={13} height={13} className="ml-1 inline align-[-1px]" />
                </Link>
                <p className="mt-0.5 text-ink/80">{overlap.note}</p>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <details className="mt-6 rounded-xl border border-line px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">What was scored</summary>
        <dl className="mt-3 space-y-3">
          <div>
            <dt className="text-xs font-medium text-subtle">The idea</dt>
            <dd className="mt-0.5 whitespace-pre-line text-ink/80">{input.idea}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-subtle">The problem it solves</dt>
            <dd className="mt-0.5 whitespace-pre-line text-ink/80">{input.problem}</dd>
          </div>
          {answers.map(([question, answer]) => (
            <div key={question}>
              <dt className="text-xs font-medium text-subtle">{question}</dt>
              <dd className="mt-0.5 text-ink/80">{answer}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
