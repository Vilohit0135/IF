import { getCover } from "@/lib/ideas";

/** Serves an idea's cover image from the database. */
export async function GET(request: Request, context: RouteContext<"/covers/[id]">) {
  const { id } = await context.params;
  const ideaId = Number(id);
  if (!Number.isInteger(ideaId) || ideaId <= 0) {
    return new Response("Not found", { status: 404 });
  }

  let cover: Awaited<ReturnType<typeof getCover>>;
  try {
    cover = await getCover(ideaId);
  } catch (error) {
    // The database could not be reached even after trying again. Say so in a way no
    // browser or proxy will keep, so the next load of the page asks afresh.
    console.error(`[covers] Could not read the cover of idea ${ideaId}.`, error);
    return new Response("Try again in a moment", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "2" },
    });
  }
  if (!cover) {
    return new Response("Not found", { status: 404 });
  }

  // Pages link to covers with a ?v= stamp that changes when the image does,
  // so a stamped URL can be cached for good.
  const versioned = new URL(request.url).searchParams.has("v");
  return new Response(new Uint8Array(cover.bytes), {
    headers: {
      "Content-Type": cover.mime,
      "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
