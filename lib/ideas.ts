import "server-only";
import { db } from "./db";
import { readSimilar, type SimilarSolution } from "./idea-rules";
import type {
  CatalogIdea,
  CommentData,
  IdeaAdminRow,
  IdeaBrief,
  IdeaCardData,
  IdeaDetailData,
  IdeaEditData,
  IdeaInput,
  IdeaSections,
  IdeaSuggestion,
  RelatedIdeas,
  SearchOutcome,
  SimilarSolutions,
  UnmetNeed,
} from "./types";
import { currentScores, readStoredScores, type StoredScores } from "./writing-scores";

type Row = Record<string, unknown>;

/* ---------------------------------------------------------------- mapping */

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

function coverUrl(id: number, updatedAt: unknown): string | null {
  // The version query changes whenever the image does, so browsers can cache it forever.
  return updatedAt instanceof Date ? `/covers/${id}?v=${updatedAt.getTime()}` : null;
}

function toComment(row: Row, now: number): CommentData {
  return {
    id: row.id as number,
    author: row.author as string,
    body: row.body as string,
    ago: timeAgo(row.created_at as Date, now),
  };
}

function toCardBase(row: Row): Omit<IdeaCardData, "liked" | "saved" | "recentComments"> {
  return {
    id: row.id as number,
    alias: row.alias as string,
    name: row.name as string,
    pitch: row.pitch as string,
    summary: row.summary as string,
    audience: row.audience as string,
    builtBy: row.built_by as string,
    tags: row.tags as string[],
    coverUrl: coverUrl(row.id as number, row.cover_updated_at),
    likeCount: row.like_count as number,
    commentCount: row.comment_count as number,
    isNew: row.is_new as boolean,
  };
}

/** The details-page columns of an ideas row. */
function toSections(row: Row): IdeaSections {
  return {
    problem: row.problem as string,
    outcomes: row.outcomes as string,
    howItWorks: row.how_it_works as string,
    exampleInput: row.example_input as string,
    exampleOutput: row.example_output as string,
    worksWith: row.works_with as string,
    humanRole: row.human_role as string,
    dataNote: row.data_note as string,
    improvements: row.improvements as string,
    userGain: row.user_gain as string,
    sellingPoint: row.selling_point as string,
    contact: row.contact as string,
  };
}

/** The similar-solutions columns of an ideas row. */
function toSimilar(row: Row): SimilarSolutions {
  return { searched: row.similar_at !== null, solutions: readSimilar(row.similar_solutions) };
}

function isDbError(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === code;
}
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/* ------------------------------------------------------------------ reads */

/** Every idea with its counts, newest first, plus the viewer's own likes and saves. */
export async function getGallery(viewerId: number | null): Promise<IdeaCardData[]> {
  const sql = db();
  const [ideas, recent, likes, saves] = await Promise.all([
    sql`
      SELECT i.id, i.alias, i.name, i.pitch, i.summary, i.audience, i.built_by,
             i.tags, i.cover_updated_at,
             i.created_at > now() - interval '7 days' AS is_new,
             (SELECT count(*)::int FROM idea_likes l WHERE l.idea_id = i.id) AS like_count,
             (SELECT count(*)::int FROM idea_comments c WHERE c.idea_id = i.id) AS comment_count
      FROM ideas i
      ORDER BY i.created_at DESC, i.id DESC
    `,
    sql`
      SELECT id, idea_id, body, created_at, author
      FROM (
        SELECT c.id, c.idea_id, c.body, c.created_at, u.name AS author,
               row_number() OVER (
                 PARTITION BY c.idea_id ORDER BY c.created_at DESC, c.id DESC
               ) AS rank
        FROM idea_comments c
        JOIN users u ON u.id = c.user_id
      ) ranked
      WHERE rank <= 2
      ORDER BY created_at, id
    `,
    viewerId === null
      ? Promise.resolve([] as Row[])
      : sql`SELECT idea_id FROM idea_likes WHERE user_id = ${viewerId}`,
    viewerId === null
      ? Promise.resolve([] as Row[])
      : sql`SELECT idea_id FROM idea_saves WHERE user_id = ${viewerId}`,
  ]);

  const now = Date.now();
  const likedIds = new Set(likes.map((row) => row.idea_id as number));
  const savedIds = new Set(saves.map((row) => row.idea_id as number));
  const recentByIdea = new Map<number, CommentData[]>();
  for (const row of recent) {
    const list = recentByIdea.get(row.idea_id as number) ?? [];
    list.push(toComment(row, now));
    recentByIdea.set(row.idea_id as number, list);
  }

  return ideas.map((row) => ({
    ...toCardBase(row),
    liked: likedIds.has(row.id as number),
    saved: savedIds.has(row.id as number),
    recentComments: recentByIdea.get(row.id as number) ?? [],
  }));
}

/** The ideas one person has saved, most recently saved first. */
export async function getSavedIdeas(userId: number): Promise<IdeaCardData[]> {
  const rows = await db()`
    SELECT i.id, i.alias, i.name, i.pitch, i.summary, i.audience, i.built_by,
           i.tags, i.cover_updated_at,
           i.created_at > now() - interval '7 days' AS is_new,
           (SELECT count(*)::int FROM idea_likes l WHERE l.idea_id = i.id) AS like_count,
           (SELECT count(*)::int FROM idea_comments c WHERE c.idea_id = i.id) AS comment_count,
           EXISTS (
             SELECT 1 FROM idea_likes l WHERE l.idea_id = i.id AND l.user_id = ${userId}
           ) AS liked
    FROM idea_saves s
    JOIN ideas i ON i.id = s.idea_id
    WHERE s.user_id = ${userId}
    ORDER BY s.created_at DESC, i.id DESC
  `;
  // The list is shown as tiles, which have no comment preview.
  return rows.map((row) => ({
    ...toCardBase(row),
    liked: row.liked as boolean,
    saved: true,
    recentComments: [],
  }));
}

/** One idea with its full comment thread, or null when the alias is unknown. */
export async function getIdeaByAlias(
  alias: string,
  viewerId: number | null,
): Promise<IdeaDetailData | null> {
  const sql = db();
  const ideas = await sql`
    SELECT i.id, i.alias, i.name, i.pitch, i.summary, i.audience, i.built_by,
           i.tags, i.cover_updated_at, i.problem, i.outcomes, i.how_it_works,
           i.example_input, i.example_output, i.works_with, i.human_role, i.data_note,
           i.improvements, i.user_gain, i.selling_point, i.similar_solutions, i.similar_at,
           i.contact,
           i.created_at > now() - interval '7 days' AS is_new,
           (SELECT count(*)::int FROM idea_likes l WHERE l.idea_id = i.id) AS like_count,
           (SELECT count(*)::int FROM idea_comments c WHERE c.idea_id = i.id) AS comment_count,
           EXISTS (
             SELECT 1 FROM idea_likes l
             WHERE l.idea_id = i.id AND l.user_id = ${viewerId}::int
           ) AS liked,
           EXISTS (
             SELECT 1 FROM idea_saves s
             WHERE s.idea_id = i.id AND s.user_id = ${viewerId}::int
           ) AS saved
    FROM ideas i
    WHERE i.alias = ${alias}
  `;
  const idea = ideas[0];
  if (!idea) return null;

  const [comments, related] = await Promise.all([
    sql`
      SELECT c.id, c.body, c.created_at, u.name AS author
      FROM idea_comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.idea_id = ${idea.id}
      ORDER BY c.created_at DESC, c.id DESC
      LIMIT 200
    `,
    getRelated(idea.id as number),
  ]);

  const now = Date.now();
  return {
    ...toCardBase(idea),
    liked: idea.liked as boolean,
    saved: idea.saved as boolean,
    ...toSections(idea),
    similar: toSimilar(idea),
    comments: comments.map((row) => toComment(row, now)),
    related,
  };
}

/** What the Launch address needs to know about an idea: its name and where its app is hosted. Null when the alias is unknown. */
export async function getIdeaLaunch(
  alias: string,
): Promise<{ alias: string; name: string; appUrl: string } | null> {
  const rows = await db()`SELECT alias, name, app_url FROM ideas WHERE alias = ${alias}`;
  const row = rows[0];
  return row
    ? { alias: row.alias as string, name: row.name as string, appUrl: row.app_url as string }
    : null;
}

/* --------------------------------------------------------------- feedback */

/** Sets (or clears) one person's like. Returns false when the idea is gone. */
export async function setLike(ideaId: number, userId: number, liked: boolean): Promise<boolean> {
  const sql = db();
  try {
    if (liked) {
      await sql`
        INSERT INTO idea_likes (idea_id, user_id) VALUES (${ideaId}, ${userId})
        ON CONFLICT DO NOTHING
      `;
    } else {
      await sql`DELETE FROM idea_likes WHERE idea_id = ${ideaId} AND user_id = ${userId}`;
    }
    return true;
  } catch (error) {
    if (isDbError(error, FOREIGN_KEY_VIOLATION)) return false;
    throw error;
  }
}

/** Puts an idea on (or takes it off) one person's saved list. Returns false when the idea is gone. */
export async function setSaved(ideaId: number, userId: number, saved: boolean): Promise<boolean> {
  const sql = db();
  try {
    if (saved) {
      await sql`
        INSERT INTO idea_saves (idea_id, user_id) VALUES (${ideaId}, ${userId})
        ON CONFLICT DO NOTHING
      `;
    } else {
      await sql`DELETE FROM idea_saves WHERE idea_id = ${ideaId} AND user_id = ${userId}`;
    }
    return true;
  } catch (error) {
    if (isDbError(error, FOREIGN_KEY_VIOLATION)) return false;
    throw error;
  }
}

/** Adds a comment. Returns false when the idea is gone. */
export async function addComment(ideaId: number, userId: number, body: string): Promise<boolean> {
  try {
    await db()`
      INSERT INTO idea_comments (idea_id, user_id, body) VALUES (${ideaId}, ${userId}, ${body})
    `;
    return true;
  } catch (error) {
    if (isDbError(error, FOREIGN_KEY_VIOLATION)) return false;
    throw error;
  }
}

/* ------------------------------------------------------------------ admin */

export async function listIdeasForAdmin(): Promise<IdeaAdminRow[]> {
  const rows = await db()`
    SELECT i.id, i.alias, i.name, i.pitch, i.cover_updated_at, i.score,
           (SELECT count(*)::int FROM idea_likes l WHERE l.idea_id = i.id) AS like_count,
           (SELECT count(*)::int FROM idea_comments c WHERE c.idea_id = i.id) AS comment_count
    FROM ideas i
    ORDER BY i.created_at DESC, i.id DESC
  `;
  return rows.map((row) => ({
    id: row.id as number,
    alias: row.alias as string,
    name: row.name as string,
    pitch: row.pitch as string,
    likeCount: row.like_count as number,
    commentCount: row.comment_count as number,
    coverUrl: coverUrl(row.id as number, row.cover_updated_at),
    score: row.score as number | null,
  }));
}

export async function getIdeaForEdit(id: number): Promise<IdeaEditData | null> {
  const rows = await db()`
    SELECT id, alias, name, pitch, summary, audience, built_by, tags, problem, outcomes,
           how_it_works, example_input, example_output, works_with, human_role, data_note,
           improvements, user_gain, selling_point, similar_solutions, similar_at,
           contact, app_url, scores, cover_updated_at
    FROM ideas WHERE id = ${id}
  `;
  const row = rows[0];
  if (!row) return null;
  const text = {
    pitch: row.pitch as string,
    summary: row.summary as string,
    ...toSections(row),
  };
  return {
    id: row.id as number,
    alias: row.alias as string,
    name: row.name as string,
    appUrl: row.app_url as string,
    audience: row.audience as string,
    builtBy: row.built_by as string,
    tags: row.tags as string[],
    ...text,
    similar: toSimilar(row),
    scores: currentScores(readStoredScores(row.scores), text),
    coverUrl: coverUrl(row.id as number, row.cover_updated_at),
  };
}

/** An idea's stored scores, each with the hash of the text it was given for. */
export async function getIdeaScores(id: number): Promise<StoredScores> {
  const rows = await db()`SELECT scores FROM ideas WHERE id = ${id}`;
  return readStoredScores(rows[0]?.scores);
}

export type SaveResult = { ok: true; id: number } | { ok: false; reason: "alias-taken" | "not-found" };

/** What is stored about how well an idea's text reads, worked out when it is saved. */
export type IdeaScoring = { scores: StoredScores; overall: number | null };

export async function createIdea(input: IdeaInput, scoring: IdeaScoring): Promise<SaveResult> {
  try {
    const rows = await db()`
      INSERT INTO ideas (alias, name, pitch, summary, audience, built_by, tags, problem, outcomes,
                         how_it_works, example_input, example_output, works_with, human_role,
                         data_note, improvements, user_gain, selling_point, similar_solutions,
                         similar_at, contact, app_url, scores, score)
      VALUES (${input.alias}, ${input.name}, ${input.pitch}, ${input.summary}, ${input.audience},
              ${input.builtBy}, ${input.tags}, ${input.problem}, ${input.outcomes},
              ${input.howItWorks}, ${input.exampleInput}, ${input.exampleOutput},
              ${input.worksWith}, ${input.humanRole}, ${input.dataNote}, ${input.improvements},
              ${input.userGain}, ${input.sellingPoint},
              ${JSON.stringify(input.similar.solutions)}::jsonb,
              CASE WHEN ${input.similar.searched}::boolean THEN now() END, ${input.contact},
              ${input.appUrl}, ${JSON.stringify(scoring.scores)}::jsonb, ${scoring.overall})
      RETURNING id
    `;
    return { ok: true, id: rows[0].id as number };
  } catch (error) {
    if (isDbError(error, UNIQUE_VIOLATION)) return { ok: false, reason: "alias-taken" };
    throw error;
  }
}

export async function updateIdea(
  id: number,
  input: IdeaInput,
  scoring: IdeaScoring,
): Promise<SaveResult> {
  try {
    const rows = await db()`
      UPDATE ideas
      SET alias = ${input.alias}, name = ${input.name}, pitch = ${input.pitch},
          summary = ${input.summary}, audience = ${input.audience}, built_by = ${input.builtBy},
          tags = ${input.tags}, problem = ${input.problem}, outcomes = ${input.outcomes},
          how_it_works = ${input.howItWorks}, example_input = ${input.exampleInput},
          example_output = ${input.exampleOutput}, works_with = ${input.worksWith},
          human_role = ${input.humanRole}, data_note = ${input.dataNote},
          improvements = ${input.improvements}, user_gain = ${input.userGain},
          selling_point = ${input.sellingPoint},
          similar_solutions = ${JSON.stringify(input.similar.solutions)}::jsonb,
          similar_at = CASE WHEN ${input.similar.searched}::boolean
                            THEN COALESCE(similar_at, now()) END,
          contact = ${input.contact}, app_url = ${input.appUrl},
          scores = ${JSON.stringify(scoring.scores)}::jsonb,
          score = ${scoring.overall}, updated_at = now()
      WHERE id = ${id}
      RETURNING id
    `;
    return rows.length > 0 ? { ok: true, id } : { ok: false, reason: "not-found" };
  } catch (error) {
    if (isDbError(error, UNIQUE_VIOLATION)) return { ok: false, reason: "alias-taken" };
    throw error;
  }
}

/** Removes an idea together with its likes, comments and cover image. */
export async function deleteIdea(id: number): Promise<void> {
  const sql = db();
  await sql.transaction([
    // Ideas that listed this one as related choose a replacement on their next visit.
    sql`
      UPDATE ideas SET related_at = NULL
      WHERE id IN (SELECT idea_id FROM idea_related WHERE related_id = ${id})
    `,
    sql`DELETE FROM ideas WHERE id = ${id}`,
  ]);
}

/* ------------------------------------------------------ similar solutions */

/** What an idea's page says it does, for the search for who else does the same. */
export async function getIdeaBrief(id: number): Promise<IdeaBrief | null> {
  const rows = await db()`
    SELECT name, pitch, summary, audience, problem, outcomes, how_it_works
    FROM ideas WHERE id = ${id}
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    name: row.name as string,
    pitch: row.pitch as string,
    summary: row.summary as string,
    audience: row.audience as string,
    problem: row.problem as string,
    outcomes: row.outcomes as string,
    howItWorks: row.how_it_works as string,
  };
}

/**
 * Stores what a web search found for an idea whose list was not settled yet. A list
 * an admin has saved in the meantime is left alone. The idea's `updated_at` is not
 * touched: this is not an edit, and the related-ideas lists should not go stale over it.
 */
export async function saveSearchedSimilar(id: number, solutions: SimilarSolution[]): Promise<void> {
  await db()`
    UPDATE ideas
    SET similar_solutions = ${JSON.stringify(solutions)}::jsonb, similar_at = now()
    WHERE id = ${id} AND similar_at IS NULL
  `;
}

/* ---------------------------------------------------------- ai suggestions */

/**
 * Every idea's text, for the AI to read, with the moment it was read. A related
 * list made from this catalogue is stamped with that moment (see saveRelated).
 */
export async function listCatalog(): Promise<{ ideas: CatalogIdea[]; readAt: Date }> {
  const rows = await db()`
    SELECT id, alias, name, pitch, summary, audience, tags, problem, how_it_works,
           cover_updated_at, now() AS read_at
    FROM ideas
    ORDER BY id
  `;
  return {
    readAt: (rows[0]?.read_at as Date | undefined) ?? new Date(),
    ideas: rows.map((row) => ({
      id: row.id as number,
      alias: row.alias as string,
      name: row.name as string,
      pitch: row.pitch as string,
      summary: row.summary as string,
      audience: row.audience as string,
      tags: row.tags as string[],
      problem: row.problem as string,
      howItWorks: row.how_it_works as string,
      coverUrl: coverUrl(row.id as number, row.cover_updated_at),
    })),
  };
}

/**
 * An idea's stored related list. It stops being fresh as soon as any idea is
 * added or edited after it was made, because a better match may now exist.
 */
async function getRelated(ideaId: number): Promise<RelatedIdeas> {
  const sql = db();
  const [state, rows] = await Promise.all([
    sql`
      SELECT related_at IS NOT NULL
             AND related_at >= (SELECT max(updated_at) FROM ideas) AS fresh
      FROM ideas WHERE id = ${ideaId}
    `,
    sql`
      SELECT i.id, i.alias, i.name, i.cover_updated_at, r.reason
      FROM idea_related r
      JOIN ideas i ON i.id = r.related_id
      WHERE r.idea_id = ${ideaId}
      ORDER BY r.position
    `,
  ]);
  return {
    fresh: (state[0]?.fresh as boolean | undefined) ?? false,
    ideas: rows.map(
      (row): IdeaSuggestion => ({
        id: row.id as number,
        alias: row.alias as string,
        name: row.name as string,
        coverUrl: coverUrl(row.id as number, row.cover_updated_at),
        reason: row.reason as string,
      }),
    ),
  };
}

/**
 * Replaces an idea's related list, best first. `readAt` is when the catalogue the
 * picks were made from was read, so an edit made since then still counts as newer.
 */
export async function saveRelated(
  ideaId: number,
  readAt: Date,
  picks: { id: number; reason: string }[],
): Promise<void> {
  const sql = db();
  await sql.transaction([
    sql`DELETE FROM idea_related WHERE idea_id = ${ideaId}`,
    ...picks.map(
      (pick, position) => sql`
        INSERT INTO idea_related (idea_id, related_id, position, reason)
        VALUES (${ideaId}, ${pick.id}, ${position}, ${pick.reason})
      `,
    ),
    sql`UPDATE ideas SET related_at = ${readAt} WHERE id = ${ideaId}`,
  ]);
}

/** How many searches one person ran in the last hour, for the hourly limit. */
export async function countRecentSearches(userId: number): Promise<number> {
  const rows = await db()`
    SELECT count(*)::int AS total FROM idea_searches
    WHERE user_id = ${userId} AND created_at > now() - interval '1 hour'
  `;
  return rows[0].total as number;
}

export async function logSearch(
  userId: number,
  query: string,
  outcome: SearchOutcome,
  matchedIds: number[],
): Promise<void> {
  await db()`
    INSERT INTO idea_searches (user_id, query, outcome, matched_ids)
    VALUES (${userId}, ${query}, ${outcome}, ${matchedIds}::int[])
  `;
}

/**
 * Every search that found no idea, newest first. That includes the ones the AI
 * did not read as a work task: they are flagged, not hidden, so nothing a person
 * typed goes missing from the admin list.
 */
export async function listUnmetNeeds(): Promise<UnmetNeed[]> {
  const rows = await db()`
    SELECT s.id, s.query, s.outcome, s.created_at, u.name AS author, u.email
    FROM idea_searches s
    JOIN users u ON u.id = s.user_id
    WHERE s.outcome <> 'matched'
    ORDER BY s.created_at DESC, s.id DESC
    LIMIT 200
  `;
  const now = Date.now();
  return rows.map((row) => ({
    id: row.id as number,
    query: row.query as string,
    unclear: row.outcome === "unclear",
    author: row.author as string,
    email: row.email as string,
    ago: timeAgo(row.created_at as Date, now),
  }));
}

/* ----------------------------------------------------------------- covers */

export async function saveCover(ideaId: number, mime: string, bytes: Buffer): Promise<void> {
  const sql = db();
  await sql.transaction([
    sql`
      INSERT INTO idea_covers (idea_id, mime, bytes)
      VALUES (${ideaId}, ${mime}, decode(${bytes.toString("base64")}, 'base64'))
      ON CONFLICT (idea_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes
    `,
    sql`UPDATE ideas SET cover_updated_at = now() WHERE id = ${ideaId}`,
  ]);
}

export async function removeCover(ideaId: number): Promise<void> {
  const sql = db();
  await sql.transaction([
    sql`DELETE FROM idea_covers WHERE idea_id = ${ideaId}`,
    sql`UPDATE ideas SET cover_updated_at = NULL WHERE id = ${ideaId}`,
  ]);
}

/*
 * A cover is read from the database in pieces of this many bytes, several at once.
 * One big answer travels slowly and is sometimes cut off part-way: a 2.5 MB cover
 * read in one go took about half a minute and failed one time in three. Pieces this
 * size arrive in well under a second each. Most covers fit in the first piece, so
 * they still cost a single query.
 */
const COVER_PIECE_BYTES = 256 * 1024;

/** A read that only asks for data can safely be asked again when the connection drops. */
async function readAgainOnFailure<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
}

export async function getCover(ideaId: number): Promise<{ mime: string; bytes: Buffer } | null> {
  const sql = db();
  const piece = (start: number) =>
    readAgainOnFailure(
      () => sql`
        SELECT mime, length(bytes) AS size,
               encode(substring(bytes from ${start + 1}::int for ${COVER_PIECE_BYTES}::int), 'base64') AS data
        FROM idea_covers WHERE idea_id = ${ideaId}
      `,
    );

  const [first] = await piece(0);
  if (!first) return null;
  const size = first.size as number;

  const starts: number[] = [];
  for (let start = COVER_PIECE_BYTES; start < size; start += COVER_PIECE_BYTES) starts.push(start);
  const rest = await Promise.all(starts.map(piece));

  const bytes = Buffer.concat(
    [first, ...rest.map((rows) => rows[0])].map((row) => Buffer.from((row?.data ?? "") as string, "base64")),
  );
  // The image was replaced or removed between two pieces, so these don't belong
  // together. The page that asked is out of date; its next load links to the new image.
  if (bytes.length !== size || rest.some((rows) => rows[0]?.size !== size)) {
    throw new Error(`The cover of idea ${ideaId} changed while it was being read.`);
  }
  return { mime: first.mime as string, bytes };
}
