import Link from "next/link";
import { ideaPath } from "@/lib/paths";
import type { IdeaSuggestion } from "@/lib/types";
import { Cover } from "./cover";
import { ArrowUpRightIcon } from "./icons";

/** A suggested idea as one clickable row: its picture, its name and why it was suggested. */
export function IdeaSuggestionRow({ idea }: { idea: IdeaSuggestion }) {
  return (
    <Link
      href={ideaPath(idea.alias)}
      className="group flex items-center gap-3.5 rounded-xl border border-line bg-surface p-2.5 pr-4 text-left transition-colors hover:border-accent/40"
    >
      <Cover
        alias={idea.alias}
        name={idea.name}
        coverUrl={idea.coverUrl}
        className="w-24 shrink-0 rounded-lg sm:w-28"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold group-hover:text-accent-strong">{idea.name}</p>
        <p className="mt-0.5 text-sm text-muted">{idea.reason}</p>
      </div>
      <ArrowUpRightIcon className="shrink-0 text-subtle group-hover:text-accent-strong" />
    </Link>
  );
}
