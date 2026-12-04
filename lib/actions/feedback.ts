"use server";

import { refresh } from "next/cache";
import { getViewer } from "@/lib/auth";
import { addComment, setLike, setSaved } from "@/lib/ideas";

const MAX_COMMENT_LENGTH = 2000;

function toIdeaId(value: unknown): number | null {
  const id = typeof value === "number" ? value : Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** How switching a like or a save on or off ended. */
export type ToggleResult = { ok: true } | { ok: false; error: "signed-out" | "not-found" };

/** Sets the viewer's like on an idea to the requested state. */
export async function setLikeAction(ideaId: number, liked: boolean): Promise<ToggleResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed-out" };

  const id = toIdeaId(ideaId);
  if (id === null || !(await setLike(id, viewer.id, liked === true))) {
    return { ok: false, error: "not-found" };
  }

  refresh();
  return { ok: true };
}

/** Puts an idea on the viewer's saved list, or takes it off. */
export async function setSavedAction(ideaId: number, saved: boolean): Promise<ToggleResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "signed-out" };

  const id = toIdeaId(ideaId);
  if (id === null || !(await setSaved(id, viewer.id, saved === true))) {
    return { ok: false, error: "not-found" };
  }

  refresh();
  return { ok: true };
}

export type CommentState = { error: string | null };

export async function postCommentAction(
  _previous: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const viewer = await getViewer();
  if (!viewer) return { error: "Sign in to comment." };

  const id = toIdeaId(formData.get("ideaId"));
  const body = String(formData.get("body") ?? "").trim();
  if (id === null) return { error: "This idea no longer exists." };
  if (!body) return { error: "Write a comment first." };
  if (body.length > MAX_COMMENT_LENGTH) {
    return { error: `Keep comments under ${MAX_COMMENT_LENGTH.toLocaleString("en-US")} characters.` };
  }

  if (!(await addComment(id, viewer.id, body))) {
    return { error: "This idea no longer exists." };
  }

  refresh();
  return { error: null };
}
