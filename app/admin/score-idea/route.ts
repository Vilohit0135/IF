import { z } from "zod";
import { adminForAi } from "@/lib/admin-request";
import { CANDIDATES_PER_HOUR, CANDIDATE_LIMITS, MIN_CANDIDATE_TEXT } from "@/lib/candidate-rules";
import { countRecentCandidates } from "@/lib/candidates";
import { canonText } from "@/lib/idea-rules";
import { scoreIdea } from "@/lib/score-idea";

/*
 * Scores an idea before it is built, for the "Score your idea" dialog. Admins only.
 *
 * A run takes from a few seconds to about a minute, most of it waiting on the web
 * search and the AI model. So the answer is sent as it happens: one line of JSON
 * per step as it starts ({"step": "web"}), then the saved result
 * ({"candidate": {...}}) or what went wrong ({"error": "..."}).
 */

// Long enough for the web searches and the model on a slow day.
export const maxDuration = 180;

const REQUEST = z.object({
  idea: z.string().max(CANDIDATE_LIMITS.idea),
  problem: z.string().max(CANDIDATE_LIMITS.problem),
  audience: z.string().max(CANDIDATE_LIMITS.audience).default(""),
  frequency: z.string().max(CANDIDATE_LIMITS.frequency).default(""),
  today: z.string().max(CANDIDATE_LIMITS.today).default(""),
  web: z.boolean().default(true),
});

function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const admin = await adminForAi(request);
  if (admin instanceof Response) return admin;

  const parsed = REQUEST.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "That request couldn't be read.");
  const input = {
    idea: canonText(parsed.data.idea),
    problem: canonText(parsed.data.problem),
    audience: canonText(parsed.data.audience),
    frequency: canonText(parsed.data.frequency),
    today: canonText(parsed.data.today),
    web: parsed.data.web,
  };
  if (input.idea.length < MIN_CANDIDATE_TEXT || input.problem.length < MIN_CANDIDATE_TEXT) {
    return fail(400, "Say a little more about the idea and the problem it solves.");
  }
  if ((await countRecentCandidates(admin.id)) >= CANDIDATES_PER_HOUR) {
    return fail(429, "That's a lot of ideas scored in one hour. Try again a little later.");
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: object) => {
        // Nobody is reading once the dialog has been closed.
        if (!request.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      };
      try {
        const candidate = await scoreIdea(input, admin.id, (step) => send({ step }), request.signal);
        send({ candidate });
      } catch (error) {
        if (!request.signal.aborted) {
          console.error("[score-idea] The idea could not be scored.", error);
          send({ error: "The idea couldn't be scored just now. Try again in a moment." });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by the browser going away.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      // Lines must reach the browser as they are written, not when the response ends.
      "X-Accel-Buffering": "no",
    },
  });
}
