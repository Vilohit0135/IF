"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setLikeAction } from "@/lib/actions/feedback";
import { signInPath } from "@/lib/paths";
import { HeartIcon } from "./icons";
import { NUMBER, PILL } from "./ui";

type LikeButtonProps = {
  ideaId: number;
  liked: boolean;
  count: number;
  signedIn: boolean;
  /** Where to return after signing in. */
  nextPath: string;
  /** Icon and number only, for tight spots such as grid tiles. */
  compact?: boolean;
  /** Classes for the word "Like"/"Likes", such as hiding it while the card is narrow. */
  wordClassName?: string;
};

export function LikeButton({ ideaId, liked, count, signedIn, nextPath, compact, wordClassName }: LikeButtonProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Shows the click immediately; snaps to the server's numbers when they arrive.
  const [shown, setShown] = useOptimistic({ liked, count });
  // Counts the likes given here, so the heart pops for a click but not on page load.
  const [pops, setPops] = useState(0);

  const label = (
    <>
      <span className={NUMBER}>{shown.count}</span>
      {!compact && <span className={wordClassName}>{shown.count === 1 ? "Like" : "Likes"}</span>}
    </>
  );

  if (!signedIn) {
    return (
      <Link
        href={signInPath(nextPath)}
        transitionTypes={["sign-in-open"]}
        aria-label={`${count} ${count === 1 ? "like" : "likes"}. Sign in to like`}
        className={PILL}
      >
        <HeartIcon />
        {label}
      </Link>
    );
  }

  function toggle() {
    const next = !shown.liked;
    if (next) setPops((value) => value + 1);
    startTransition(async () => {
      setShown({ liked: next, count: Math.max(0, shown.count + (next ? 1 : -1)) });
      const result = await setLikeAction(ideaId, next);
      if (!result.ok && result.error === "signed-out") {
        router.push(signInPath(nextPath), { transitionTypes: ["sign-in-open"] });
      }
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={shown.liked}
      aria-label={`${shown.liked ? "Unlike" : "Like"}. ${shown.count} ${shown.count === 1 ? "like" : "likes"}`}
      className={`${PILL} ${shown.liked ? "border-line-strong bg-accent-soft text-accent-strong" : ""}`}
    >
      <HeartIcon
        key={pops}
        filled={shown.liked}
        className={pops > 0 && shown.liked ? "animate-pop motion-reduce:animate-none" : undefined}
      />
      {label}
    </button>
  );
}
