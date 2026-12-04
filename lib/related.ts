import "server-only";
import { pickRelated } from "./ai";
import { listCatalog, saveRelated } from "./ideas";
import type { IdeaSuggestion } from "./types";

/**
 * Asks the AI which ideas belong next to this one and stores the answer, so the
 * model is called once per idea each time the catalogue changes, not on every visit.
 * Returns null when it could not be done; the caller keeps showing the stored list.
 */
export async function refreshRelated(ideaId: number): Promise<IdeaSuggestion[] | null> {
  try {
    const { ideas, readAt } = await listCatalog();
    const idea = ideas.find((item) => item.id === ideaId);
    if (!idea) return null;

    const others = ideas.filter((item) => item.id !== ideaId);
    const picks = await pickRelated(idea, others);
    await saveRelated(ideaId, readAt, picks);

    const byId = new Map(others.map((item) => [item.id, item]));
    return picks.map((pick) => {
      const related = byId.get(pick.id)!; // pickRelated only returns ideas from `others`
      return {
        id: related.id,
        alias: related.alias,
        name: related.name,
        coverUrl: related.coverUrl,
        reason: pick.reason,
      };
    });
  } catch (error) {
    console.error(`[related] Could not refresh the related ideas for idea ${ideaId}.`, error);
    return null;
  }
}
