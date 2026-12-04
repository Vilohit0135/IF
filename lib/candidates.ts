import "server-only";
import { IDEA_SCORE_PARTS } from "./candidate-rules";
import { db } from "./db";
import type { Candidate, CandidateInput, IdeaAssessment, IdeaDraft, IdeaScoreMark } from "./types";

/*
 * Every database query for scored ideas: the ideas an admin has had weighed
 * before deciding whether to build them. The weighing itself is in score-idea.ts.
 */

type Row = Record<string, unknown>;

/** A colleague who searched for the problem, as stored: the moment is kept, and "3d ago" is worked out on reading. */
type StoredSearcher = { name: string; query: string; at: string };

/** An assessment as it sits in the database. */
export type StoredAssessment = Omit<IdeaAssessment, "searchers"> & { searchers: StoredSearcher[] };

function timeAgo(date: Date, now: number): string {
  const seconds = Math.max(0, Math.round((now - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const list = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);

function toMark(value: unknown): IdeaScoreMark {
  const mark = (value ?? {}) as Row;
  return { score: typeof mark.score === "number" ? mark.score : null, reason: text(mark.reason) };
}

/** Reads a stored assessment, tolerating anything missing, so an old row can never break a page. */
function toAssessment(value: unknown, now: number): IdeaAssessment {
  const stored = (value ?? {}) as Row;
  const parts = (stored.parts ?? {}) as Row;
  return {
    score: typeof stored.score === "number" ? stored.score : null,
    parts: Object.fromEntries(
      IDEA_SCORE_PARTS.map((part) => [part, toMark(parts[part])]),
    ) as IdeaAssessment["parts"],
    audience: text(stored.audience),
    improvements: (Array.isArray(stored.improvements) ? stored.improvements : []).filter(
      (item): item is string => typeof item === "string",
    ),
    searchers: list(stored.searchers).map((searcher) => ({
      name: text(searcher.name),
      query: text(searcher.query),
      ago: timeAgo(new Date(text(searcher.at)), now),
    })),
    web: stored.web === "checked" || stored.web === "failed" ? stored.web : "skipped",
    sources: list(stored.sources).map((source) => ({
      title: text(source.title),
      url: text(source.url),
      shows: text(source.shows),
    })),
    overlaps: list(stored.overlaps).map((overlap) => ({
      id: Number(overlap.id),
      alias: text(overlap.alias),
      name: text(overlap.name),
      note: text(overlap.note),
    })),
  };
}

function toInput(value: unknown): CandidateInput {
  const input = (value ?? {}) as Row;
  return {
    idea: text(input.idea),
    problem: text(input.problem),
    audience: text(input.audience),
    frequency: text(input.frequency),
    today: text(input.today),
    web: input.web === true,
  };
}

function toCandidate(row: Row, now: number): Candidate {
  return {
    id: row.id as number,
    title: row.title as string,
    input: toInput(row.input),
    assessment: toAssessment(row.assessment, now),
    by: (row.author as string | null) ?? "Someone who has left",
    ago: timeAgo(row.created_at as Date, now),
    idea:
      row.idea_id === null
        ? null
        : { id: row.idea_id as number, alias: row.idea_alias as string, name: row.idea_name as string },
  };
}

/* ------------------------------------------------------------------ reads */

/**
 * The searches colleagues have made in the last year, newest first, for matching
 * against a new idea. `clear` is false for the ones the AI did not read as a work task.
 */
export async function listSearchesForMatching(): Promise<
  { id: number; text: string; clear: boolean; userId: number; name: string; at: Date }[]
> {
  const rows = await db()`
    SELECT s.id, s.query, s.outcome, s.user_id, s.created_at, u.name
    FROM idea_searches s
    JOIN users u ON u.id = s.user_id
    WHERE s.created_at > now() - interval '365 days'
    ORDER BY s.created_at DESC, s.id DESC
    LIMIT 400
  `;
  return rows.map((row) => ({
    id: row.id as number,
    text: row.query as string,
    clear: row.outcome !== "unclear",
    userId: row.user_id as number,
    name: row.name as string,
    at: row.created_at as Date,
  }));
}

const CANDIDATE_COLUMNS = `
  c.id, c.title, c.input, c.assessment, c.created_at, c.idea_id,
  u.name AS author, i.alias AS idea_alias, i.name AS idea_name
`;

/** Every scored idea, the highest score first. */
export async function listCandidates(): Promise<Candidate[]> {
  const rows = await db().query(`
    SELECT ${CANDIDATE_COLUMNS}
    FROM idea_candidates c
    LEFT JOIN users u ON u.id = c.created_by
    LEFT JOIN ideas i ON i.id = c.idea_id
    ORDER BY c.score DESC NULLS LAST, c.created_at DESC, c.id DESC
    LIMIT 200
  `);
  const now = Date.now();
  return rows.map((row) => toCandidate(row, now));
}

/** One scored idea, with the draft written for it if it has been converted before. */
export async function getCandidate(
  id: number,
): Promise<(Candidate & { draft: IdeaDraft | null }) | null> {
  const rows = await db().query(
    `SELECT ${CANDIDATE_COLUMNS}, c.draft
     FROM idea_candidates c
     LEFT JOIN users u ON u.id = c.created_by
     LEFT JOIN ideas i ON i.id = c.idea_id
     WHERE c.id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  return { ...toCandidate(row, Date.now()), draft: (row.draft as IdeaDraft | null) ?? null };
}

/** How many ideas one person had scored in the last hour, for the hourly limit. */
export async function countRecentCandidates(userId: number): Promise<number> {
  const rows = await db()`
    SELECT count(*)::int AS total FROM idea_candidates
    WHERE created_by = ${userId} AND created_at > now() - interval '1 hour'
  `;
  return rows[0].total as number;
}

/* ----------------------------------------------------------------- writes */

/** Saves a freshly scored idea and returns it as the screens show it. */
export async function saveCandidate(
  userId: number,
  title: string,
  input: CandidateInput,
  assessment: StoredAssessment,
): Promise<Candidate> {
  const rows = await db()`
    INSERT INTO idea_candidates (created_by, title, input, assessment, score)
    VALUES (${userId}, ${title}, ${JSON.stringify(input)}::jsonb,
            ${JSON.stringify(assessment)}::jsonb, ${assessment.score})
    RETURNING id
  `;
  const saved = await getCandidate(rows[0].id as number);
  if (!saved) throw new Error("The scored idea was saved but could not be read back.");
  return saved;
}

export async function saveCandidateDraft(id: number, draft: IdeaDraft): Promise<void> {
  await db()`UPDATE idea_candidates SET draft = ${JSON.stringify(draft)}::jsonb WHERE id = ${id}`;
}

/** Records which gallery idea a scored idea became. */
export async function linkCandidateToIdea(id: number, ideaId: number): Promise<void> {
  await db()`UPDATE idea_candidates SET idea_id = ${ideaId} WHERE id = ${id}`;
}

export async function deleteCandidate(id: number): Promise<void> {
  await db()`DELETE FROM idea_candidates WHERE id = ${id}`;
}
