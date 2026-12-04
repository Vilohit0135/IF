import { scoreBand } from "@/lib/idea-rules";
import { NUMBER, SCORE_BADGE } from "./ui";

/** A writing score as a small coloured chip: green when high, yellow when moderate, red when low. */
export function ScoreBadge({ mark, className = "" }: { mark: number; className?: string }) {
  return (
    <span
      className={`inline-block rounded px-1 font-semibold ${NUMBER} ${SCORE_BADGE[scoreBand(mark)]} ${className}`}
    >
      {mark}
    </span>
  );
}
