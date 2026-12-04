import { z } from "zod";
import { adminForAi } from "@/lib/admin-request";
import { draftEdge, findSimilarSolutions } from "@/lib/ai";
import { LIMITS, MIN_SCORED_LENGTH, SIMILAR_LIMITS, canonText, readSimilar } from "@/lib/idea-rules";

/*
 * The idea form's help with the market for an idea. Admins only.
 *
 *   search  looks on the web for companies and products that already offer something
 *           like the idea, and answers {"solutions": [...]}
 *   draft   writes a first draft of "Where we go further" from the idea's text and
 *           that list, and answers {"improvements", "userGain", "sellingPoint"}
 *
 * Nothing is saved here: the answer goes into the form, and the admin saves the idea.
 * This is a route and not a server action so the form can call it off when it is left.
 */

// A search is a few web searches and two model calls; on a slow day that takes a while.
export const maxDuration = 180;

const REQUEST = z.object({
  action: z.enum(["search", "draft"]),
  // The idea as far as the form has it.
  idea: z.object({
    name: z.string().max(LIMITS.name).default(""),
    pitch: z.string().max(LIMITS.pitch).default(""),
    summary: z.string().max(LIMITS.summary).default(""),
    audience: z.string().max(LIMITS.audience).default(""),
    problem: z.string().max(LIMITS.problem).default(""),
    outcomes: z.string().max(LIMITS.outcomes).default(""),
    howItWorks: z.string().max(LIMITS.howItWorks).default(""),
  }),
  // The similar solutions in the form, for a draft to compare the idea with.
  similar: z.array(z.unknown()).max(SIMILAR_LIMITS.count).default([]),
});

function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const admin = await adminForAi(request);
  if (admin instanceof Response) return admin;

  const parsed = REQUEST.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "That request couldn't be read.");

  const { action } = parsed.data;
  const idea = {
    name: canonText(parsed.data.idea.name),
    pitch: canonText(parsed.data.idea.pitch),
    summary: canonText(parsed.data.idea.summary),
    audience: canonText(parsed.data.idea.audience),
    problem: canonText(parsed.data.idea.problem),
    outcomes: canonText(parsed.data.idea.outcomes),
    howItWorks: canonText(parsed.data.idea.howItWorks),
  };
  // The pitch is the least there has to be: it says what the idea does.
  if (idea.pitch.length < MIN_SCORED_LENGTH) {
    return fail(400, "Write the one-line pitch first, so there is something to go on.");
  }

  const options = { signal: request.signal };
  try {
    if (action === "search") {
      return Response.json({ solutions: await findSimilarSolutions(idea, options) });
    }
    return Response.json(await draftEdge(idea, readSimilar(parsed.data.similar), options));
  } catch (error) {
    // The form was left while the answer was on its way; nobody is waiting.
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error(`[market] Could not ${action} for "${idea.name}".`, error);
    return fail(
      502,
      action === "search"
        ? "The web search didn't work just now. Try again in a moment."
        : "The draft couldn't be written just now. Try again in a moment.",
    );
  }
}
