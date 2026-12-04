"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { deleteCandidateAction } from "@/lib/actions/admin";
import type { Candidate } from "@/lib/types";
import { AssessmentView } from "./assessment-view";
import { ConvertButton } from "./convert-button";
import { FormButton } from "./form-button";
import { Modal } from "./modal";
import { ScoreBadge } from "./score-badge";
import { BUTTON_DANGER, BUTTON_QUIET, NUMBER } from "./ui";

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

/** The evidence behind a scored idea, in a line. */
function evidenceLine({ assessment }: Candidate): string {
  return [
    count(assessment.searchers.length, "colleague search", "colleague searches"),
    assessment.web === "checked"
      ? count(assessment.sources.length, "web source", "web sources")
      : "web not searched",
    assessment.overlaps.length > 0 ? `overlaps ${assessment.overlaps[0].name}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The ideas that have been scored, in the order given (the page passes the highest
 * idea score first, so the strongest candidates to build are at the top). Opening
 * one shows its full result, from where it can be converted into a gallery idea or
 * deleted.
 */
export function CandidateList({ candidates }: { candidates: Candidate[] }) {
  const [openId, setOpenId] = useState<number | null>(null);

  // Next.js keeps this page alive in the background after a navigation, such as the
  // one Convert makes. The result is closed as the page is put away, so coming back
  // never finds it still open.
  useLayoutEffect(() => () => setOpenId(null), []);

  // Found afresh on every render: a scored idea that has just been deleted closes its own dialog.
  const open = candidates.find((candidate) => candidate.id === openId) ?? null;

  return (
    <>
      <p className="mb-3 text-sm text-muted">
        <span className={`font-medium text-ink ${NUMBER}`}>{candidates.length}</span>{" "}
        {candidates.length === 1 ? "idea" : "ideas"}, the highest idea score first
      </p>

      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-sm shadow-ink/5">
        {candidates.map((candidate) => (
          <li
            key={candidate.id}
            className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 transition-colors hover:bg-wash/60 sm:px-5"
          >
            <span className="text-sm">
              {candidate.assessment.score === null ? (
                <span className="text-faint">
                  <span aria-hidden="true">–</span>
                  <span className="sr-only">No score</span>
                </span>
              ) : (
                <>
                  <ScoreBadge mark={candidate.assessment.score} className="px-1.5 py-0.5" />
                  <span className="sr-only"> idea score out of 100</span>
                </>
              )}
            </span>

            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="truncate font-medium">{candidate.title}</span>
                {candidate.idea && (
                  <Link
                    href={`/admin/ideas/${candidate.idea.id}`}
                    className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-strong ring-1 ring-line hover:bg-surface"
                  >
                    In the gallery
                  </Link>
                )}
              </p>
              <p className="truncate text-sm text-muted">{evidenceLine(candidate)}</p>
              <p className="text-xs text-subtle">
                {candidate.ago} · {candidate.by}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOpenId(candidate.id)}
              aria-label={`View the result for ${candidate.title}`}
              className={BUTTON_QUIET}
            >
              View
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <Modal
          key={open.id}
          title={open.title}
          subtitle={`Scored ${open.ago} by ${open.by}`}
          onClose={() => setOpenId(null)}
          footer={
            <>
              <DeleteCandidate id={open.id} />
              <div className="ml-auto">
                <ConvertButton candidate={open} />
              </div>
            </>
          }
        >
          <AssessmentView candidate={open} />
        </Modal>
      )}
    </>
  );
}

/** Deletes a scored idea, after a second press to confirm. A gallery idea made from it stays. */
function DeleteCandidate({ id }: { id: number }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
      >
        Delete
      </button>
    );
  }
  return (
    <form action={deleteCandidateAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <span className="text-sm text-muted">Delete this scored idea?</span>
      <button type="button" autoFocus onClick={() => setConfirming(false)} className={BUTTON_QUIET}>
        Keep it
      </button>
      <FormButton busyLabel="Deleting…" className={BUTTON_DANGER}>
        Delete
      </FormButton>
    </form>
  );
}
