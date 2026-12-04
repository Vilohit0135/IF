"use client";

import { useActionState } from "react";
import Link from "next/link";
import { convertCandidateAction, type ConvertState } from "@/lib/actions/admin";
import type { Candidate } from "@/lib/types";
import { ArrowRightIcon } from "./icons";
import { BUTTON_PRIMARY, BUTTON_QUIET } from "./ui";

const INITIAL: ConvertState = { error: null };

/**
 * Turns a scored idea into the start of a gallery idea: a draft of its page is
 * written and the new idea form opens with it filled in. For one that is already in
 * the gallery, the button opens that idea instead.
 */
export function ConvertButton({ candidate }: { candidate: Candidate }) {
  const [state, formAction, pending] = useActionState(convertCandidateAction, INITIAL);

  if (candidate.idea) {
    return (
      <Link href={`/admin/ideas/${candidate.idea.id}`} className={BUTTON_QUIET}>
        Open the idea
        <ArrowRightIcon />
      </Link>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      <input type="hidden" name="id" value={candidate.id} />
      {state.error && (
        <p role="alert" className="text-xs text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={BUTTON_PRIMARY}>
        {pending && (
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
          />
        )}
        {pending ? "Writing the draft…" : "Convert into an idea"}
        {!pending && <ArrowRightIcon />}
      </button>
    </form>
  );
}
