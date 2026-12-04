import type { CommentData } from "@/lib/types";
import { Avatar } from "./avatar";

/** One comment bubble. `clamp` shortens long comments, for previews on cards. */
export function CommentItem({
  comment,
  clamp,
  className = "flex",
}: {
  comment: CommentData;
  clamp?: boolean;
  /** Overrides the bubble's display, for hiding it at some sizes. */
  className?: string;
}) {
  return (
    <li className={`${className} gap-2.5 rounded-lg border border-line/70 bg-surface p-3`}>
      <Avatar name={comment.author} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold">{comment.author}</span>
          <span className="shrink-0 text-[11px] text-subtle">{comment.ago}</span>
        </div>
        <p
          className={`mt-0.5 whitespace-pre-wrap text-sm text-ink/80 [overflow-wrap:anywhere] ${
            clamp ? "line-clamp-2" : ""
          }`}
        >
          {comment.body}
        </p>
      </div>
    </li>
  );
}
