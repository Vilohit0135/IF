"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { aiConfigured, draftIdea } from "@/lib/ai";
import { getViewer } from "@/lib/auth";
import {
  deleteCandidate,
  getCandidate,
  linkCandidateToIdea,
  saveCandidateDraft,
} from "@/lib/candidates";
import {
  LIMITS,
  SCORED_FIELDS,
  SIMILAR_LIMITS,
  canonText,
  isWebLink,
  parseContact,
  readSimilar,
  type ScoredField,
  type SimilarSolution,
} from "@/lib/idea-rules";
import {
  createIdea,
  deleteIdea,
  getIdeaScores,
  removeCover,
  saveCover,
  updateIdea,
} from "@/lib/ideas";
import type { IdeaInput } from "@/lib/types";
import { settleScores } from "@/lib/writing-scores";

const MAX_COVER_BYTES = 4 * 1024 * 1024;

/** The form's text fields that have nothing but a length limit to pass. */
const PLAIN_FIELDS = [
  "summary",
  "audience",
  "builtBy",
  "problem",
  "outcomes",
  "howItWorks",
  "exampleInput",
  "exampleOutput",
  "worksWith",
  "humanRole",
  "dataNote",
  "improvements",
  "userGain",
  "sellingPoint",
] as const;

export type IdeaFormValues = {
  name: string;
  alias: string;
  contact: string;
  appUrl: string;
  pitch: string;
  tags: string;
} & Record<(typeof PLAIN_FIELDS)[number], string>;

export type IdeaFormState = {
  error: string | null;
  fieldErrors: Partial<Record<keyof IdeaFormValues | "cover" | "similar", string>>;
  /** What was submitted, so the form can keep it after a failed save. */
  values: IdeaFormValues | null;
};

/** Identifies an image by its leading bytes; the browser-supplied type is not trusted. */
function sniffImageType(bytes: Buffer): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x89 && bytes.toString("latin1", 1, 4) === "PNG") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.toString("latin1", 0, 4) === "GIF8") return "image/gif";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

function text(formData: FormData, key: string): string {
  return canonText(String(formData.get(key) ?? ""));
}

/** The similar solutions as the form sends them: every row that has anything in it, each part on one line. */
function readSimilarRows(formData: FormData): SimilarSolution[] {
  const part = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
  try {
    const rows: unknown = JSON.parse(String(formData.get("similar") ?? "[]"));
    if (!Array.isArray(rows)) return [];
    return rows
      .map((row) => {
        const entry = (typeof row === "object" && row !== null ? row : {}) as Record<string, unknown>;
        return { name: part(entry.name), offers: part(entry.offers), url: part(entry.url) };
      })
      .filter((row) => row.name || row.offers || row.url);
  } catch {
    return [];
  }
}

/** What is wrong with the similar solutions as typed, or null when they can be saved. */
function similarProblem(rows: SimilarSolution[]): string | null {
  if (rows.length > SIMILAR_LIMITS.count) return `List at most ${SIMILAR_LIMITS.count} similar solutions.`;
  if (rows.some((row) => !row.name)) return "Give every similar solution a name, or remove its row.";
  if (rows.some((row) => row.name.length > SIMILAR_LIMITS.name || row.offers.length > SIMILAR_LIMITS.offers)) {
    return `Keep each name under ${SIMILAR_LIMITS.name} characters and each description under ${SIMILAR_LIMITS.offers}.`;
  }
  if (rows.some((row) => row.url && (row.url.length > SIMILAR_LIMITS.url || !isWebLink(row.url)))) {
    return "A link has to start with https://. Fix it, or leave it empty.";
  }
  const names = rows.map((row) => row.name.toLowerCase());
  if (new Set(names).size < names.length) return "The same name is listed twice. Remove one of the rows.";
  return null;
}

/** The score seals the form sends along, one per field it had scored. */
function readTokens(formData: FormData): Record<string, unknown> {
  try {
    const tokens: unknown = JSON.parse(String(formData.get("scoreTokens") ?? "{}"));
    return typeof tokens === "object" && tokens !== null ? (tokens as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function saveIdeaAction(
  _previous: IdeaFormState,
  formData: FormData,
): Promise<IdeaFormState> {
  const values = {
    name: text(formData, "name"),
    alias: text(formData, "alias").toLowerCase(),
    contact: text(formData, "contact"),
    appUrl: text(formData, "appUrl"),
    pitch: text(formData, "pitch"),
    tags: text(formData, "tags"),
    ...Object.fromEntries(PLAIN_FIELDS.map((field) => [field, text(formData, field)])),
  } as IdeaFormValues;
  const fail = (error: string | null, fieldErrors: IdeaFormState["fieldErrors"] = {}) => ({
    error,
    fieldErrors,
    values,
  });

  const viewer = await getViewer();
  if (!viewer?.isAdmin) return fail("Only Idea Factory admins can save ideas.");

  const fieldErrors: IdeaFormState["fieldErrors"] = {};
  if (!values.name) fieldErrors.name = "Give the idea a name.";
  else if (values.name.length > LIMITS.name) {
    fieldErrors.name = `Keep the name under ${LIMITS.name} characters.`;
  }

  if (!values.alias) fieldErrors.alias = "Add an alias for the URL.";
  else if (values.alias.length > LIMITS.alias || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.alias)) {
    fieldErrors.alias = `Use lowercase letters, numbers and single hyphens, up to ${LIMITS.alias} characters.`;
  }

  if (!values.contact) fieldErrors.contact = "Add where people can reach the team.";
  else if (values.contact.length > LIMITS.contact || !parseContact(values.contact)) {
    fieldErrors.contact = "Enter an email address, or a link that starts with https://.";
  }

  // Optional: an idea whose app isn't live yet has no link.
  if (values.appUrl && (values.appUrl.length > LIMITS.appUrl || !isWebLink(values.appUrl))) {
    fieldErrors.appUrl = "Enter the app's full address, starting with https://.";
  }

  if (!values.pitch) fieldErrors.pitch = "Add a one-line pitch.";
  else if (values.pitch.length > LIMITS.pitch) {
    fieldErrors.pitch = `Keep the pitch under ${LIMITS.pitch} characters.`;
  }

  for (const field of PLAIN_FIELDS) {
    if (values[field].length > LIMITS[field]) {
      fieldErrors[field] = `Keep this under ${LIMITS[field].toLocaleString("en-US")} characters.`;
    }
  }

  const tags = values.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  if (tags.length > LIMITS.tags) fieldErrors.tags = `Use at most ${LIMITS.tags} tags.`;
  else if (tags.some((tag) => tag.length > LIMITS.tag)) {
    fieldErrors.tags = `Keep each tag under ${LIMITS.tag} characters.`;
  }

  const similarRows = readSimilarRows(formData);
  const similarError = similarProblem(similarRows);
  if (similarError) fieldErrors.similar = similarError;

  let cover: { mime: string; bytes: Buffer } | null = null;
  const file = formData.get("cover");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_COVER_BYTES) {
      fieldErrors.cover = "Choose an image smaller than 4 MB.";
    } else {
      const bytes = Buffer.from(await file.arrayBuffer());
      const mime = sniffImageType(bytes);
      if (mime) cover = { mime, bytes };
      else fieldErrors.cover = "Choose a PNG, JPEG, WebP or GIF image.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return fail("Fix the highlighted fields and save again.", fieldErrors);
  }

  // The list is settled once the web has been searched for it or an admin has put
  // something in it. Until then the idea's page does the search when it is first opened.
  const solutions = readSimilar(similarRows);
  const input: IdeaInput = {
    ...values,
    tags,
    similar: {
      searched: formData.get("similarSearched") === "yes" || solutions.length > 0,
      solutions,
    },
  };

  const rawId = formData.get("id");
  const existingId = rawId ? Number(rawId) : null;
  if (existingId !== null && !(Number.isInteger(existingId) && existingId > 0)) {
    return fail("This idea no longer exists.");
  }

  // The overall score is worked out afresh on every save, from each field's score.
  const scoredTexts = Object.fromEntries(
    SCORED_FIELDS.map((field) => [field, values[field]]),
  ) as Record<ScoredField, string>;
  const scoring = await settleScores(
    scoredTexts,
    { name: values.name, pitch: values.pitch },
    existingId === null ? {} : await getIdeaScores(existingId),
    readTokens(formData),
  );

  const saved =
    existingId === null
      ? await createIdea(input, scoring)
      : await updateIdea(existingId, input, scoring);
  if (!saved.ok) {
    return saved.reason === "alias-taken"
      ? fail("Fix the highlighted fields and save again.", {
          alias: "Another idea already uses this alias.",
        })
      : fail("This idea no longer exists.");
  }

  // A new idea that began as a scored idea is tied to it, so the scored list shows where it went.
  const candidateId = Number(formData.get("candidateId"));
  if (existingId === null && Number.isInteger(candidateId) && candidateId > 0) {
    await linkCandidateToIdea(candidateId, saved.id);
  }

  if (cover) await saveCover(saved.id, cover.mime, cover.bytes);
  else if (formData.get("removeCover") === "on") await removeCover(saved.id);

  redirect("/admin");
}

export async function deleteIdeaAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return;

  const id = Number(formData.get("id"));
  if (Number.isInteger(id) && id > 0) {
    await deleteIdea(id);
  }
  refresh();
}

/* ---------------------------------------------------------- scored ideas */

export type ConvertState = { error: string | null };

/**
 * Turns a scored idea into the start of a gallery idea: writes a draft of its page
 * (once; it is kept) and opens the new idea form filled in with it. Nothing is
 * published until the admin saves that form.
 */
export async function convertCandidateAction(
  _previous: ConvertState,
  formData: FormData,
): Promise<ConvertState> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return { error: "Only Idea Factory admins can do this." };

  const id = Number(formData.get("id"));
  const candidate = Number.isInteger(id) && id > 0 ? await getCandidate(id) : null;
  if (!candidate) return { error: "This scored idea no longer exists." };
  // Already in the gallery: go and edit that idea instead of starting a second one.
  if (candidate.idea) redirect(`/admin/ideas/${candidate.idea.id}`);

  if (!candidate.draft) {
    if (!aiConfigured()) return { error: "The AI isn't set up, so the draft can't be written." };
    try {
      await saveCandidateDraft(id, await draftIdea(candidate.input, candidate.title));
    } catch (error) {
      console.error(`[convert] Could not draft a page for scored idea ${id}.`, error);
      return { error: "The draft couldn't be written just now. Try again in a moment." };
    }
  }
  redirect(`/admin/ideas/new?from=${id}`);
}

export async function deleteCandidateAction(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return;

  const id = Number(formData.get("id"));
  if (Number.isInteger(id) && id > 0) {
    await deleteCandidate(id);
  }
  refresh();
}
