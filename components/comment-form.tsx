"use client";

import { useActionState } from "react";
import Link from "next/link";
import { postCommentAction, type CommentState } from "@/lib/actions/feedback";
import { signInPath } from "@/lib/paths";
import { BUTTON_PRIMARY, FIELD } from "./ui";

type CommentFormProps = {
  ideaId: number;
  signedIn: boolean;
  /** Where to return after signing in. */
  nextPath: string;
  /** A roomier text area, for the details page. */
  roomy?: boolean;
};

const INITIAL: CommentState = { error: null };

export function CommentForm({ ideaId, signedIn, nextPath, roomy }: CommentFormProps) {
  const [state, formAction, pending] = useActionState(postCommentAction, INITIAL);

  if (!signedIn) {
    return (
      <Link
        href={signInPath(nextPath)}
        transitionTypes={["sign-in-open"]}
        className="flex h-9 items-center justify-center rounded-lg border border-dashed border-line-strong bg-accent-soft/60 px-3 text-sm font-medium text-accent-strong hover:bg-accent-soft"
      >
        Sign in to add a comment
      </Link>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="ideaId" value={ideaId} />
      <div className={roomy ? "space-y-2" : "flex items-start gap-2"}>
        {roomy ? (
          <textarea
            name="body"
            required
            rows={3}
            maxLength={2000}
            aria-label="Your comment"
            placeholder="Add a comment or feature request…"
            className={FIELD}
          />
        ) : (
          <input
            name="body"
            required
            maxLength={2000}
            autoComplete="off"
            aria-label="Your comment"
            placeholder="Add a comment…"
            className={`${FIELD} h-9 min-w-0`}
          />
        )}
        <button type="submit" disabled={pending} className={BUTTON_PRIMARY}>
          {pending ? "Posting…" : "Post"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
