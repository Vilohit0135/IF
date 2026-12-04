"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { endOtherSession, endOtherSessions, endSession, getViewer, renameUser } from "@/lib/auth";
import { MAX_NAME_LENGTH } from "@/lib/profile-rules";

export type NameState = {
  /** The name as it now stands: the saved one, or what was typed when the save was turned down. */
  name: string;
  error: string | null;
  saved: boolean;
};

/** Changes the name shown in the header and next to the viewer's comments. */
export async function updateNameAction(_previous: NameState, formData: FormData): Promise<NameState> {
  // Runs of spaces and line breaks become one space, so a name always sits on one line.
  const name = String(formData.get("name") ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const fail = (error: string): NameState => ({ name, error, saved: false });

  const viewer = await getViewer();
  if (!viewer) return fail("Sign in again to change your name.");
  if (!name) return fail("Enter your name.");
  if (name.length > MAX_NAME_LENGTH) {
    return fail(`Keep your name under ${MAX_NAME_LENGTH} characters.`);
  }

  await renameUser(viewer.id, name);
  refresh();
  return { name, error: null, saved: true };
}

/** Signs the viewer out of one browser, picked from the list on the security page. */
export async function signOutSessionAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer) return;

  const id = Number(formData.get("sessionId"));
  if (!Number.isInteger(id) || id <= 0) return;

  // Ending the session in use is an ordinary sign-out: the cookie goes too.
  if (id === viewer.sessionId) {
    await endSession();
    redirect("/");
  }

  await endOtherSession(viewer, id);
  refresh();
}

/** Signs the viewer out everywhere except the browser they are using. */
export async function signOutOtherSessionsAction(): Promise<void> {
  const viewer = await getViewer();
  if (!viewer) return;

  await endOtherSessions(viewer);
  refresh();
}
