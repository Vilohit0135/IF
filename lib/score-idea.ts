import "server-only";
import { findProblemEvidence, judgeCandidate, type WebResult } from "./ai";
import { IDEA_SCORE_PARTS, type ScoringStep } from "./candidate-rules";
import { listSearchesForMatching, saveCandidate, type StoredAssessment } from "./candidates";
import { listCatalog } from "./ideas";
import type { Candidate, CandidateInput, IdeaScoreMark } from "./types";

/*
 * Scores an idea before it is built. The score has four parts, and each one stands
 * on evidence the admin can check:
 *
 *   Demand here        colleagues who searched the gallery for this problem
 *   Demand elsewhere   web pages that show people have it too (optional)
 *   How much it helps  who has it, how often, and what it costs them today
 *   How new it is      what the gallery already covers
 *
 * A part with nothing to stand on gets no mark and stays out of the average, and
 * its reason says why. The overall score is the average of the parts that were marked.
 */

/** The search history counts as "enough to tell" once it holds this many clear searches from this many people. */
const ENOUGH_SEARCHES = 30;
const ENOUGH_SEARCHERS = 10;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * "Demand here" comes straight from the search history, so the same history always
 * gives the same mark. One colleague is weak evidence and ten are strong. Nobody
 * having searched only counts against an idea once the history is big enough to
 * mean something; before that there is simply nothing to go on.
 */
function demandHere(
  people: number,
  searches: number,
  history: { searches: number; people: number },
): IdeaScoreMark {
  if (people > 0) {
    const score = people >= 10 ? 95 : people >= 5 ? 85 : people >= 3 ? 70 : people === 2 ? 55 : 40;
    return {
      score,
      reason: `${plural(people, "colleague has", "colleagues have")} searched the gallery for this, ${plural(searches, "time", "times")} in all.`,
    };
  }
  if (history.searches >= ENOUGH_SEARCHES && history.people >= ENOUGH_SEARCHERS) {
    return {
      score: 10,
      reason: `Nobody has searched for this, out of ${history.searches} searches by ${history.people} colleagues in the last year.`,
    };
  }
  return {
    score: null,
    reason: `Too little search history to tell: ${plural(history.searches, "search", "searches")} by ${plural(history.people, "person", "people")} so far. This part is left out of the score.`,
  };
}

const wholeMark = (value: number) => Math.min(100, Math.max(0, Math.round(value)));
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

/**
 * Scores one idea and saves the result. `report` is called as each step starts, so
 * the dialog can show how far along it is.
 */
export async function scoreIdea(
  input: CandidateInput,
  userId: number,
  report: (step: ScoringStep) => void,
  signal?: AbortSignal,
): Promise<Candidate> {
  report("history");
  const [searches, { ideas: catalog }] = await Promise.all([listSearchesForMatching(), listCatalog()]);

  let web: WebResult[] | null = null;
  let webState: StoredAssessment["web"] = "skipped";
  if (input.web) {
    report("web");
    try {
      web = await findProblemEvidence(input, { signal });
      webState = "checked";
    } catch (error) {
      if (signal?.aborted) throw error;
      // The idea is still scored on everything else; the result says the web part is missing.
      console.error("[score-idea] The web search failed.", error);
      webState = "failed";
    }
  }

  report("weighing");
  const judged = await judgeCandidate(
    input,
    { searches: searches.map(({ id, text }) => ({ id, text })), catalog, web },
    { signal },
  );

  // The model points at what it was given by id or by place; anything else is dropped.
  const matched = searches.filter((search) => judged.searchIds.includes(search.id));
  const catalogById = new Map(catalog.map((idea) => [idea.id, idea]));
  const overlaps = judged.overlaps.flatMap((overlap) => {
    const idea = catalogById.get(overlap.id);
    const note = oneLine(overlap.note);
    return idea && note ? [{ id: idea.id, alias: idea.alias, name: idea.name, note }] : [];
  });
  const usedSources = new Set<number>();
  const sources = judged.sources.flatMap((source) => {
    const result = web?.[source.index];
    const shows = oneLine(source.shows);
    if (!result || !shows || usedSources.has(source.index)) return [];
    usedSources.add(source.index);
    return [{ title: result.title, url: result.url, shows }];
  });

  const clear = searches.filter((search) => search.clear);
  const parts: StoredAssessment["parts"] = {
    here: demandHere(new Set(matched.map((search) => search.userId)).size, matched.length, {
      searches: clear.length,
      people: new Set(clear.map((search) => search.userId)).size,
    }),
    elsewhere:
      webState === "checked"
        ? { score: wholeMark(judged.elsewhere.score), reason: oneLine(judged.elsewhere.reason) }
        : {
            score: null,
            reason:
              webState === "failed"
                ? "The web search didn't work this time, so this part is left out of the score."
                : "The web wasn't searched, so this part is left out of the score.",
          },
    helps: { score: wholeMark(judged.helps.score), reason: oneLine(judged.helps.reason) },
    newness: { score: wholeMark(judged.newness.score), reason: oneLine(judged.newness.reason) },
  };
  const marked = IDEA_SCORE_PARTS.flatMap((part) => {
    const score = parts[part].score;
    return score === null ? [] : [score];
  });

  const assessment: StoredAssessment = {
    score:
      marked.length === 0
        ? null
        : Math.round(marked.reduce((sum, score) => sum + score, 0) / marked.length),
    parts,
    audience: oneLine(judged.audience),
    improvements: judged.improvements.map(oneLine).filter(Boolean).slice(0, 5),
    searchers: matched.map((search) => ({
      name: search.name,
      query: search.text,
      at: search.at.toISOString(),
    })),
    web: webState,
    sources,
    overlaps,
  };

  report("saving");
  const title = oneLine(judged.title).slice(0, 80) || "Untitled idea";
  return saveCandidate(userId, title, input, assessment);
}
