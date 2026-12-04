import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { aiConfigured, scoreWriting } from "./ai";
import {
  MIN_SCORED_LENGTH,
  SCORED_FIELDS,
  SCORE_PARTS,
  averageScore,
  canonText,
  toFieldScore,
  type FieldScore,
  type IdeaScores,
  type ScoredField,
} from "./idea-rules";

/*
 * A score belongs to one exact piece of text. While someone writes, the form asks
 * for scores field by field; when they save, the server has to know that the
 * numbers it stores are the ones it gave for the words being saved. So every
 * score leaves the server with a seal over the field, the text and the marks, and
 * the form hands the seal back with the save. A score without a matching seal is
 * worked out again.
 */

/** A field's marks as stored with the idea: `hash` says which text they are for. */
export type StoredScore = FieldScore & { hash: string };
export type StoredScores = Partial<Record<ScoredField, StoredScore>>;

function textHash(field: ScoredField, text: string): string {
  return createHash("sha256").update(`${field}\n${canonText(text)}`).digest("base64url").slice(0, 22);
}

function seal(payload: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set. Add it to .env.local.");
  return createHmac("sha256", secret).update(`writing-score:${payload}`).digest("base64url");
}

/** Seals a score to the text it was given for, to hand to the form. */
export function sealScore(field: ScoredField, text: string, score: FieldScore): string {
  const payload = Buffer.from(
    JSON.stringify({ f: field, h: textHash(field, text), s: SCORE_PARTS.map((part) => score[part]) }),
  ).toString("base64url");
  return `${payload}.${seal(payload)}`;
}

/** The score inside a seal, when the seal is ours and was made for this field and text. */
function openScore(token: unknown, field: ScoredField, text: string): FieldScore | null {
  if (typeof token !== "string") return null;
  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length > 0) return null;

  const expected = Buffer.from(seal(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const { f, h, s } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (f !== field || h !== textHash(field, text)) return null;
    if (!Array.isArray(s) || s.length !== SCORE_PARTS.length) return null;
    if (!s.every((mark) => typeof mark === "number")) return null;
    return toFieldScore({ relevance: s[0], clarity: s[1], specificity: s[2], grammar: s[3] });
  } catch {
    return null;
  }
}

/** Reads the scores column, keeping only what has the right shape. */
export function readStoredScores(value: unknown): StoredScores {
  if (typeof value !== "object" || value === null) return {};
  const stored: StoredScores = {};
  for (const field of SCORED_FIELDS) {
    const entry = (value as Record<string, unknown>)[field] as Record<string, unknown> | undefined;
    if (typeof entry !== "object" || entry === null || typeof entry.hash !== "string") continue;
    if (!SCORE_PARTS.every((part) => typeof entry[part] === "number")) continue;
    stored[field] = {
      ...toFieldScore(entry as Record<(typeof SCORE_PARTS)[number], number>),
      hash: entry.hash,
    };
  }
  return stored;
}

/**
 * The stored scores that still belong to the idea's text, as the form shows them.
 * One given for words that have since been changed some other way is left out.
 */
export function currentScores(
  stored: StoredScores,
  texts: Record<ScoredField, string>,
): IdeaScores {
  const scores: IdeaScores = {};
  for (const field of SCORED_FIELDS) {
    const entry = stored[field];
    if (entry?.hash === textHash(field, texts[field])) scores[field] = toFieldScore(entry);
  }
  return scores;
}

/**
 * The scores to store with an idea that is being saved. A field whose text has not
 * changed keeps its score; one the form already had scored uses that; anything else
 * is scored now. A field the AI cannot score right now is left without one, so a
 * save never fails because of it. `overall` is the average of the scored fields.
 */
export async function settleScores(
  texts: Record<ScoredField, string>,
  idea: { name: string; pitch: string },
  previous: StoredScores,
  tokens: Record<string, unknown>,
): Promise<{ scores: StoredScores; overall: number | null }> {
  const scores: StoredScores = {};
  const unscored: ScoredField[] = [];

  for (const field of SCORED_FIELDS) {
    const text = canonText(texts[field]);
    if (text.length < MIN_SCORED_LENGTH) continue;

    const hash = textHash(field, text);
    const kept = previous[field]?.hash === hash ? previous[field] : undefined;
    const fromForm = kept ? null : openScore(tokens[field], field, text);
    if (kept) scores[field] = kept;
    else if (fromForm) scores[field] = { ...fromForm, hash };
    else unscored.push(field);
  }

  if (unscored.length > 0 && aiConfigured()) {
    await Promise.all(
      unscored.map(async (field) => {
        const text = canonText(texts[field]);
        try {
          // Short patience: the person is waiting for the save to finish.
          const score = await scoreWriting(field, text, idea, { quick: true });
          scores[field] = { ...score, hash: textHash(field, text) };
        } catch (error) {
          console.error(`[scores] Could not score "${field}" while saving.`, error);
        }
      }),
    );
  }

  return { scores, overall: averageScore(Object.values(scores)) };
}
