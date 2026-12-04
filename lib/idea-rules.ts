// The rules for an idea's text: how long each part can be, which parts get a writing
// score, and how the stored text is read back. The server enforces them and the forms
// and pages explain or follow them, so they live outside the server-only code.

/** The longest each part of an idea can be, in characters (tags: how many). */
export const LIMITS = {
  name: 80,
  alias: 60,
  pitch: 160,
  summary: 400,
  audience: 60,
  builtBy: 60,
  contact: 200,
  appUrl: 500,
  tags: 4,
  tag: 28,
  problem: 800,
  outcomes: 800,
  howItWorks: 800,
  exampleInput: 800,
  exampleOutput: 1500,
  worksWith: 120,
  humanRole: 240,
  dataNote: 240,
  improvements: 800,
  userGain: 800,
  sellingPoint: 300,
} as const;

/* ---------------------------------------------------------------- scores */

/** The parts of an idea whose writing is scored, in the order the form shows them. */
export const SCORED_FIELDS = [
  "pitch",
  "summary",
  "problem",
  "outcomes",
  "howItWorks",
  "exampleInput",
  "exampleOutput",
  "humanRole",
  "dataNote",
  "improvements",
  "userGain",
  "sellingPoint",
] as const;
export type ScoredField = (typeof SCORED_FIELDS)[number];

/** What each piece of writing is marked on, from 0 to 100. */
export const SCORE_PARTS = ["relevance", "clarity", "specificity", "grammar"] as const;
export type ScorePart = (typeof SCORE_PARTS)[number];

/** One field's marks. `overall` is the average of the four parts. */
export type FieldScore = Record<ScorePart, number> & { overall: number };

/** The marks of every field that has them. */
export type IdeaScores = Partial<Record<ScoredField, FieldScore>>;

/** Text shorter than this says too little to be scored. */
export const MIN_SCORED_LENGTH = 12;

/**
 * Text as it is stored and scored: line breaks as "\n", no space around the edges.
 * A browser sends a form's line breaks as "\r\n", so the same words can arrive in
 * two spellings; this makes them one.
 */
export function canonText(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

function wholeMark(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** A field's marks from its four parts. */
export function toFieldScore(parts: Record<ScorePart, number>): FieldScore {
  const marks = SCORE_PARTS.map((part) => wholeMark(parts[part]));
  return {
    relevance: marks[0],
    clarity: marks[1],
    specificity: marks[2],
    grammar: marks[3],
    overall: Math.round(marks.reduce((sum, mark) => sum + mark, 0) / marks.length),
  };
}

/** An idea's overall score: the average of its scored fields. Null when none is scored. */
export function averageScore(scores: Iterable<FieldScore>): number | null {
  const overalls = Array.from(scores, (score) => score.overall);
  if (overalls.length === 0) return null;
  return Math.round(overalls.reduce((sum, mark) => sum + mark, 0) / overalls.length);
}

/** The short name of each part, as the form shows it beside its mark. */
export const SCORE_PART_LABELS: Record<ScorePart, string> = {
  relevance: "Relevance",
  clarity: "Clarity",
  specificity: "Specific",
  grammar: "Grammar",
};

/** How a mark reads at a glance. Each band has its own colour: green, yellow and red. */
export type ScoreBand = "high" | "moderate" | "low";

/** The bands from best to worst, with the marks each one covers. */
export const SCORE_BANDS: readonly { band: ScoreBand; label: string; range: string }[] = [
  { band: "high", label: "High", range: "80 and above" },
  { band: "moderate", label: "Moderate", range: "60 to 79" },
  { band: "low", label: "Low", range: "below 60" },
];

export function scoreBand(mark: number): ScoreBand {
  return mark >= 80 ? "high" : mark >= 60 ? "moderate" : "low";
}

/* ----------------------------------------------------------------- lists */

/**
 * The items of a section written one per line ("Sound familiar?", "What you get",
 * "How it works"). A bullet or a number typed at the start of a line is dropped,
 * because the page adds its own.
 */
export function toLines(text: string): string[] {
  return canonText(text)
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•–]|\d{1,2}[.)])\s+/, "").trim())
    .filter(Boolean);
}

/* ----------------------------------------------------- similar solutions */

/**
 * A company or product that already offers something like an idea. `url` is the web
 * page that says so; it is empty for one an admin added without a link.
 */
export type SimilarSolution = { name: string; offers: string; url: string };

/** How many similar solutions an idea can list, and how long each part can be. */
export const SIMILAR_LIMITS = { count: 8, name: 80, offers: 240, url: 500 } as const;

/** Whether a similar solution's link is one a browser can safely open. */
export function isWebLink(value: string): boolean {
  return /^https?:\/\//i.test(value) && URL.canParse(value);
}

/**
 * Reads a list of similar solutions that came from somewhere else (the database, the
 * AI), keeping what fits the rules: a name, at most one line each, a real link or none.
 */
export function readSimilar(value: unknown): SimilarSolution[] {
  if (!Array.isArray(value)) return [];
  const oneLine = (part: unknown) => (typeof part === "string" ? part.replace(/\s+/g, " ").trim() : "");

  const solutions: SimilarSolution[] = [];
  for (const entry of value as Record<string, unknown>[]) {
    if (typeof entry !== "object" || entry === null) continue;
    const name = oneLine(entry.name).slice(0, SIMILAR_LIMITS.name);
    const url = oneLine(entry.url);
    if (!name || solutions.some((other) => other.name.toLowerCase() === name.toLowerCase())) continue;
    solutions.push({
      name,
      offers: oneLine(entry.offers).slice(0, SIMILAR_LIMITS.offers),
      url: url.length <= SIMILAR_LIMITS.url && isWebLink(url) ? url : "",
    });
    if (solutions.length === SIMILAR_LIMITS.count) break;
  }
  return solutions;
}

/* --------------------------------------------------------------- contact */

export type TeamContact = { kind: "email"; address: string } | { kind: "link"; url: string };

/**
 * Reads what the admin typed as the team's contact: an email address or a web
 * link, such as a chat channel. Null when it is neither.
 */
export function parseContact(value: string): TeamContact | null {
  const contact = value.trim();
  if (/^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/.test(contact)) return { kind: "email", address: contact };
  if (/^https?:\/\//i.test(contact) && URL.canParse(contact)) return { kind: "link", url: contact };
  return null;
}
