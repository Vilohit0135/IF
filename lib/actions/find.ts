"use server";

import { aiConfigured, matchIdeas } from "@/lib/ai";
import { getViewer } from "@/lib/auth";
import { countRecentSearches, listCatalog, logSearch } from "@/lib/ideas";
import type { IdeaSuggestion, SearchOutcome } from "@/lib/types";

const MAX_QUERY_LENGTH = 500;
/** Each search calls the AI model, so one person gets this many an hour. */
const SEARCHES_PER_HOUR = 20;

export type FindState =
  | { status: "idle" }
  | { status: "matched"; ideas: IdeaSuggestion[] }
  /** A real need that no idea covers. */
  | { status: "unmet" }
  /** The text did not read as a work task, so the person is asked to say more. */
  | { status: "unclear" }
  | { status: "error"; message: string };

/** Finds the ideas that fit a problem described in the person's own words. */
export async function findIdeasAction(_previous: FindState, formData: FormData): Promise<FindState> {
  const fail = (message: string): FindState => ({ status: "error", message });

  const viewer = await getViewer();
  if (!viewer) return fail("Sign in to search.");
  if (!aiConfigured()) return fail("Search isn't set up yet. Ask the Idea Factory admins.");

  const query = String(formData.get("query") ?? "").trim();
  if (!query) return fail("Describe what you're trying to get done first.");
  if (query.length > MAX_QUERY_LENGTH) {
    return fail(`Keep it under ${MAX_QUERY_LENGTH} characters.`);
  }

  if ((await countRecentSearches(viewer.id)) >= SEARCHES_PER_HOUR) {
    return fail("That's a lot of searches for one hour. Try again a little later.");
  }

  const { ideas: catalog } = await listCatalog();
  let result: Awaited<ReturnType<typeof matchIdeas>>;
  try {
    result = await matchIdeas(query, catalog);
  } catch (error) {
    console.error("[find] The search could not be run.", error);
    return fail("We couldn't run the search just now. Try again in a moment.");
  }

  const outcome: SearchOutcome = !result.needIsClear
    ? "unclear"
    : result.matches.length > 0
      ? "matched"
      : "unmet";
  await logSearch(
    viewer.id,
    query,
    outcome,
    result.matches.map((match) => match.id),
  );
  if (outcome !== "matched") return { status: outcome };

  const byId = new Map(catalog.map((idea) => [idea.id, idea]));
  return {
    status: "matched",
    ideas: result.matches.map((match) => {
      const idea = byId.get(match.id)!; // matchIdeas only returns ideas from the catalogue
      return {
        id: idea.id,
        alias: idea.alias,
        name: idea.name,
        coverUrl: idea.coverUrl,
        reason: match.reason,
      };
    }),
  };
}
