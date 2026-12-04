import "server-only";
import { aiConfigured } from "./ai";
import { getViewer, type Viewer } from "./auth";

/**
 * The checks every admin-only AI route makes before it does anything: the request
 * comes from this site's own pages (as server actions require), the person is an
 * admin, and the AI is set up. Returns the admin, or the response to send instead.
 */
export async function adminForAi(request: Request): Promise<Viewer | Response> {
  const refuse = (status: number, error: string) => Response.json({ error }, { status });

  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    return refuse(403, "Not allowed.");
  }

  const viewer = await getViewer();
  if (!viewer?.isAdmin) return refuse(403, "Only Idea Factory admins can use this.");
  if (!aiConfigured()) return refuse(503, "The AI isn't set up yet.");
  return viewer;
}
