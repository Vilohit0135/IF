import { Suspense } from "react";
import { aiConfigured } from "@/lib/ai";
import type { SimilarSolution } from "@/lib/idea-rules";
import { searchSimilar } from "@/lib/similar";
import type { SimilarSolutions } from "@/lib/types";
import { ArrowUpRightIcon } from "./icons";
import { PageSection } from "./page-section";

/**
 * The "Who else does this" section of an idea's page: companies and products that
 * already offer something like it. The list is kept in the database. For an idea whose
 * list has never been settled, the web is searched now: the rest of the page shows
 * straight away and the list takes its place as soon as it is ready.
 */
export function SimilarSolutionsSection({
  ideaId,
  similar,
}: {
  ideaId: number;
  similar: SimilarSolutions;
}) {
  if (similar.searched || !aiConfigured()) return <SimilarList solutions={similar.solutions} />;

  return (
    <Suspense fallback={<SimilarList solutions={[]} searching />}>
      <Searched ideaId={ideaId} />
    </Suspense>
  );
}

async function Searched({ ideaId }: { ideaId: number }) {
  return <SimilarList solutions={(await searchSimilar(ideaId)) ?? []} />;
}

function hostOf(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : url;
}

/** Renders nothing when there are no similar solutions, unless a search is on its way. */
function SimilarList({ solutions, searching }: { solutions: SimilarSolution[]; searching?: boolean }) {
  if (solutions.length === 0 && !searching) return null;

  return (
    <PageSection title="Who else does this">
      {searching ? (
        <>
          <p role="status" className="mt-2 text-sm text-subtle">
            Searching the web for companies that offer something similar. This can take up to a
            minute.
          </p>
          <div aria-hidden="true" className="mt-3 grid animate-pulse gap-3 sm:grid-cols-2">
            <div className="h-24 rounded-xl bg-wash" />
            <div className="h-24 rounded-xl bg-wash" />
          </div>
        </>
      ) : (
        <>
          <ul className={`mt-3 grid gap-3 ${solutions.length > 1 ? "sm:grid-cols-2" : ""}`}>
            {solutions.map((solution) => (
              <li key={solution.name} className="rounded-xl border border-line p-4 text-sm">
                {solution.url ? (
                  // A page someone else wrote: opened in a new tab, and not vouched for.
                  <a
                    href={solution.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-semibold text-accent-strong hover:text-ink [overflow-wrap:anywhere]"
                  >
                    {solution.name}
                    <ArrowUpRightIcon width={13} height={13} className="ml-1 inline align-[-1px]" />
                  </a>
                ) : (
                  <p className="font-semibold [overflow-wrap:anywhere]">{solution.name}</p>
                )}
                {solution.offers && <p className="mt-1 text-ink/80">{solution.offers}</p>}
                {solution.url && <p className="mt-1.5 text-xs text-subtle">{hostOf(solution.url)}</p>}
              </li>
            ))}
          </ul>
          {solutions.some((solution) => solution.url) && (
            <p className="mt-3 text-xs text-subtle">
              What each one offers is taken from the linked page, which opens in a new tab.
            </p>
          )}
        </>
      )}
    </PageSection>
  );
}
