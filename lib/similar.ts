import "server-only";
import { findSimilarSolutions } from "./ai";
import type { SimilarSolution } from "./idea-rules";
import { getIdeaBrief, saveSearchedSimilar } from "./ideas";

/**
 * Searches the web for who already offers something like an idea and stores the
 * answer, so the search runs once per idea and not on every visit. An empty list is
 * an answer too: it is stored, and the page then has no "Who else does this" section.
 * Returns null when the search could not be done; nothing is stored, so the next
 * visit tries again.
 */
export async function searchSimilar(ideaId: number): Promise<SimilarSolution[] | null> {
  try {
    const brief = await getIdeaBrief(ideaId);
    if (!brief) return null;

    const solutions = await findSimilarSolutions(brief);
    await saveSearchedSimilar(ideaId, solutions);
    return solutions;
  } catch (error) {
    console.error(`[similar] Could not search for solutions similar to idea ${ideaId}.`, error);
    return null;
  }
}
