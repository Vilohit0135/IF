"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setSavedAction } from "@/lib/actions/feedback";
import { signInPath } from "@/lib/paths";
import { BookmarkIcon } from "./icons";
import { PILL } from "./ui";

type SaveButtonProps = {
  ideaId: number;
  saved: boolean;
  signedIn: boolean;
  /** Where to return after signing in. */
  nextPath: string;
  /** "pill" sits in a row beside Like and Share; "cover" floats on the idea's picture. */
  look?: "pill" | "cover";
  /** Icon only, for tight spots such as grid tiles. */
  compact?: boolean;
  /** Where the button sits, for the "cover" look. */
  className?: string;
};

// On a picture the button is light and slightly see-through, so it reads on any cover.
const ON_COVER =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-surface/90 text-xs font-medium shadow-sm shadow-ink/25 backdrop-blur transition-colors hover:bg-surface";

/** Keeps an idea on the viewer's saved list, which they find again on their profile. */
export function SaveButton({
  ideaId,
  saved,
  signedIn,
  nextPath,
  look = "pill",
  compact,
  className = "",
}: SaveButtonProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Shows the click immediately; snaps to the server's answer when it arrives.
  const [shown, setShown] = useOptimistic(saved);
  // Counts the saves made here, so the bookmark pops for a click but not on page load.
  const [pops, setPops] = useState(0);

  const onCover = look === "cover";
  const shape = onCover ? `${ON_COVER} ${compact ? "w-8" : "px-2.5"}` : PILL;

  if (!signedIn) {
    return (
      <Link
        href={signInPath(nextPath)}
        aria-label="Sign in to save this idea"
        title="Save"
        className={`${shape} ${onCover ? "text-ink hover:text-accent-strong" : ""} ${className}`}
      >
        <BookmarkIcon />
        {!compact && "Save"}
      </Link>
    );
  }

  function toggle() {
    const next = !shown;
    if (next) setPops((value) => value + 1);
    startTransition(async () => {
      setShown(next);
      const result = await setSavedAction(ideaId, next);
      if (!result.ok && result.error === "signed-out") {
        router.push(signInPath(nextPath));
      }
    });
  }

  const tone = onCover
    ? shown
      ? "text-accent-strong"
      : "text-ink hover:text-accent-strong"
    : shown
      ? "border-line-strong bg-accent-soft text-accent-strong"
      : "";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={shown}
      // With a label the button names itself; on its own the icon needs a name.
      aria-label={compact ? "Save" : undefined}
      title={shown ? "Saved to your profile. Click to remove" : "Save to your profile"}
      className={`${shape} ${tone} ${className}`}
    >
      <BookmarkIcon
        key={pops}
        filled={shown}
        className={pops > 0 && shown ? "animate-pop motion-reduce:animate-none" : undefined}
      />
      {!compact && (shown ? "Saved" : "Save")}
    </button>
  );
}
