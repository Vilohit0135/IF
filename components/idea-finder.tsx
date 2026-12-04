"use client";

import { useActionState, useState, type ReactNode } from "react";
import Link from "next/link";
import { findIdeasAction, type FindState } from "@/lib/actions/find";
import { signInPath } from "@/lib/paths";
import { SparkIcon } from "./icons";
import { IdeaSuggestionRow } from "./idea-suggestion";
import { BUTTON_PRIMARY } from "./ui";

const INITIAL: FindState = { status: "idle" };

const BAR = "flex items-center gap-2 rounded-2xl border bg-surface p-2 pl-4 shadow-sm shadow-ink/5";

/**
 * The search box above the gallery. A person describes a task in their own words
 * and the AI answers with the ideas that fit and why. A need that nothing covers
 * is saved for the admins, who see it under /admin/needs.
 */
export function IdeaFinder({ signedIn }: { signedIn: boolean }) {
  const [state, formAction, pending] = useActionState(findIdeasAction, INITIAL);
  const [query, setQuery] = useState("");
  // The answer the person closed. The next search returns a new one, which shows again.
  const [closed, setClosed] = useState<FindState | null>(null);
  const answer = state === closed ? INITIAL : state;

  function close() {
    setClosed(state);
    setQuery("");
  }

  return (
    <section aria-label="Find an idea" className="mx-auto mb-7 max-w-2xl px-4 sm:mb-8 sm:px-6">
      {signedIn ? (
        <form
          action={formAction}
          className={`${BAR} border-line has-[input:focus-visible]:border-accent/60 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-accent/20`}
        >
          <SparkIcon className="shrink-0 text-accent" />
          <input
            name="query"
            required
            maxLength={500}
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Describe what you're trying to get done"
            placeholder="Describe a task that eats your time…"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-sm placeholder:text-faint focus-visible:outline-none"
          />
          <button type="submit" disabled={pending} className={BUTTON_PRIMARY}>
            {pending ? "Searching…" : "Find ideas"}
          </button>
        </form>
      ) : (
        <Link
          href={signInPath("/")}
          className={`${BAR} border-dashed border-line-strong hover:border-accent/40`}
        >
          <SparkIcon className="shrink-0 text-accent" />
          <span className="min-w-0 flex-1 truncate text-left text-sm text-muted">
            Describe a task and find the idea that fits
          </span>
          <span className={BUTTON_PRIMARY}>Sign in to search</span>
        </Link>
      )}

      {/* Always present, so screen readers announce the answer when it arrives. */}
      <div aria-live="polite" aria-busy={pending} className={pending ? "opacity-60" : undefined}>
        {answer.status === "idle" && (
          <p className="mt-2 text-center text-xs text-subtle">
            {signedIn
              ? "Searches are saved so the team can see what people need."
              : "Say it in your own words and we'll point you to the ideas that fit."}
          </p>
        )}

        {answer.status === "matched" && (
          <div className="deck-enter mt-4">
            <AnswerHeading onClose={close}>
              {answer.ideas.length === 1 ? "1 idea fits" : `${answer.ideas.length} ideas fit`}
            </AnswerHeading>
            <ul className="mt-2 space-y-2">
              {answer.ideas.map((idea) => (
                <li key={idea.id}>
                  <IdeaSuggestionRow idea={idea} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {answer.status === "unmet" && (
          <Notice title="Nothing here covers that yet" onClose={close}>
            We&apos;ve noted your request, so the team can see it&apos;s needed.
          </Notice>
        )}

        {answer.status === "unclear" && (
          <Notice title="Tell us a bit more" onClose={close}>
            Describe the task itself, for example &ldquo;I spend an hour after every client call
            writing up what we agreed.&rdquo;
          </Notice>
        )}

        {answer.status === "error" && (
          <p role="alert" className="mt-2 text-center text-sm text-danger">
            {answer.message}
          </p>
        )}
      </div>
    </section>
  );
}

function AnswerHeading({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold">{children}</h2>
      <button
        type="button"
        onClick={onClose}
        className="text-xs font-medium text-muted hover:text-accent-strong"
      >
        Clear
      </button>
    </div>
  );
}

function Notice({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="deck-enter mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-left">
      <AnswerHeading onClose={onClose}>{title}</AnswerHeading>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </div>
  );
}
