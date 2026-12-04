import { Suspense } from "react";
import { aiConfigured } from "@/lib/ai";
import { refreshRelated } from "@/lib/related";
import type { IdeaSuggestion, RelatedIdeas } from "@/lib/types";
import { IdeaSuggestionRow } from "./idea-suggestion";

/**
 * The "Related ideas" block on an idea's page. The list is kept in the database.
 * When the catalogue has changed since the list was made, the stored one shows
 * straight away and the AI's new one takes its place as soon as it is ready.
 */
export function RelatedIdeasSection({ ideaId, related }: { ideaId: number; related: RelatedIdeas }) {
  if (related.fresh || !aiConfigured()) return <RelatedList ideas={related.ideas} />;

  return (
    <Suspense fallback={<RelatedList ideas={related.ideas} loading />}>
      <Refreshed ideaId={ideaId} stored={related.ideas} />
    </Suspense>
  );
}

async function Refreshed({ ideaId, stored }: { ideaId: number; stored: IdeaSuggestion[] }) {
  return <RelatedList ideas={(await refreshRelated(ideaId)) ?? stored} />;
}

/** Renders nothing when there are no related ideas, unless a list is on its way. */
function RelatedList({ ideas, loading }: { ideas: IdeaSuggestion[]; loading?: boolean }) {
  if (ideas.length === 0 && !loading) return null;

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Related ideas</h2>
      {ideas.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {ideas.map((idea) => (
            <li key={idea.id}>
              <IdeaSuggestionRow idea={idea} />
            </li>
          ))}
        </ul>
      ) : (
        <div aria-hidden="true" className="mt-3 animate-pulse space-y-2">
          <div className="h-[4.5rem] rounded-xl bg-surface" />
          <div className="h-[4.5rem] rounded-xl bg-surface" />
        </div>
      )}
    </section>
  );
}
