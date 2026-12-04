import { z } from "zod";
import { adminForAi } from "@/lib/admin-request";
import { RewriteTooLongError, rewriteWriting, scoreWriting } from "@/lib/ai";
import { LIMITS, MIN_SCORED_LENGTH, SCORED_FIELDS, canonText } from "@/lib/idea-rules";
import { sealScore } from "@/lib/writing-scores";

/*
 * The idea form's writing help: a score for one field's text, or a rewrite of it
 * together with the rewrite's score. Admins only.
 *
 * This is a route and not a server action because the form asks about several
 * fields at once and drops a request as soon as the text it was for changes.
 * Server actions run one at a time and cannot be called off.
 */

const REQUEST = z.object({
  action: z.enum(["score", "rewrite"]),
  field: z.enum(SCORED_FIELDS),
  text: z.string().max(4000),
  // The idea the text belongs to, as far as the form has it.
  name: z.string().max(LIMITS.name).default(""),
  pitch: z.string().max(LIMITS.pitch).default(""),
});

function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const admin = await adminForAi(request);
  if (admin instanceof Response) return admin;

  const parsed = REQUEST.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "That request couldn't be read.");

  const { action, field, name, pitch } = parsed.data;
  const text = canonText(parsed.data.text);
  if (text.length < MIN_SCORED_LENGTH) return fail(400, "Write a little more first.");

  const idea = { name, pitch };
  const options = { signal: request.signal };
  try {
    if (action === "score") {
      const score = await scoreWriting(field, text, idea, options);
      return Response.json({ score, token: sealScore(field, text, score) });
    }

    const rewritten = await rewriteWriting(field, text, idea, options);
    const score = await scoreWriting(field, rewritten, idea, options);
    return Response.json({ text: rewritten, score, token: sealScore(field, rewritten, score) });
  } catch (error) {
    // The form moved on (the text changed, or the page was left); nobody is waiting.
    if (request.signal.aborted) return new Response(null, { status: 499 });
    if (error instanceof RewriteTooLongError) {
      return fail(422, "The rewrite kept coming out too long. Shorten the text a little and try again.");
    }
    console.error(`[writing] Could not ${action} "${field}".`, error);
    return fail(502, action === "score" ? "Couldn't score this just now." : "The rewrite didn't work. Try again.");
  }
}
