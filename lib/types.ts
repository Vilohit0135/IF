// Shapes shared by server data functions and client components.

import type { IdeaScorePart } from "./candidate-rules";
import type { IdeaScores, SimilarSolution } from "./idea-rules";

export type CommentData = {
  id: number;
  author: string;
  body: string;
  /** Relative time such as "2h ago", computed when the page was rendered. */
  ago: string;
};

export type IdeaCardData = {
  id: number;
  alias: string;
  name: string;
  pitch: string;
  summary: string;
  audience: string;
  builtBy: string;
  tags: string[];
  coverUrl: string | null;
  likeCount: number;
  commentCount: number;
  /** Added within the last 7 days. */
  isNew: boolean;
  /** Whether the signed-in viewer has liked it. Always false when signed out. */
  liked: boolean;
  /** Whether the signed-in viewer has saved it to their profile. Always false when signed out. */
  saved: boolean;
  /** The two most recent comments, oldest first. */
  recentComments: CommentData[];
};

/** A pointer to an idea, with the AI's one-line reason for suggesting it. */
export type IdeaSuggestion = {
  id: number;
  alias: string;
  name: string;
  coverUrl: string | null;
  reason: string;
};

/** An idea's stored related list. `fresh` is false once the catalogue has changed since it was made. */
export type RelatedIdeas = { fresh: boolean; ideas: IdeaSuggestion[] };

/**
 * The text of an idea's details page, section by section. Any of it can be empty,
 * and an empty section is left off the page.
 */
export type IdeaSections = {
  /** "Sound familiar?": the reader's pain points, one per line. */
  problem: string;
  /** "What you get": the outcomes, one per line. */
  outcomes: string;
  /** "How it works": the steps, one per line. */
  howItWorks: string;
  /** "See it in action": what someone gives the tool, and what comes back. */
  exampleInput: string;
  exampleOutput: string;
  /** "Good to know": the tools it works with, where a person decides, what happens to data. */
  worksWith: string;
  humanRole: string;
  dataNote: string;
  /** "Where we go further": what the idea improves on compared with what exists, one per line. */
  improvements: string;
  /** What those improvements change for the person using it, one per line. */
  userGain: string;
  /** The main selling point: the one reason to choose this over the others. */
  sellingPoint: string;
  /** Where "Talk to the team" leads: an email address or a link. */
  contact: string;
};

/**
 * "Who else does this": the companies and products that already offer something like
 * an idea. `searched` is false until the web has been searched for them or an admin
 * has settled the list by hand; until then the idea's page searches when it is opened.
 */
export type SimilarSolutions = { searched: boolean; solutions: SimilarSolution[] };

export type IdeaDetailData = Omit<IdeaCardData, "recentComments"> &
  IdeaSections & {
    similar: SimilarSolutions;
    /** All comments, newest first. */
    comments: CommentData[];
    related: RelatedIdeas;
  };

/** What an idea's page says it does, as the AI reads it when it looks at who else does the same. */
export type IdeaBrief = {
  name: string;
  pitch: string;
  summary: string;
  audience: string;
  problem: string;
  outcomes: string;
  howItWorks: string;
};

/** A first draft of "Where we go further", written by the AI for an admin to check. */
export type EdgeDraft = Pick<IdeaSections, "improvements" | "userGain" | "sellingPoint">;

/** One idea's text, as the AI reads it when matching or relating ideas. */
export type CatalogIdea = {
  id: number;
  alias: string;
  name: string;
  pitch: string;
  summary: string;
  audience: string;
  tags: string[];
  problem: string;
  howItWorks: string;
  coverUrl: string | null;
};

/** How a "describe your problem" search ended. */
export type SearchOutcome = "matched" | "unmet" | "unclear";

/** A search that no idea covered, as the admin list shows it. */
export type UnmetNeed = {
  id: number;
  query: string;
  /** The AI did not read it as a work task (a name, a greeting, an unrelated question). */
  unclear: boolean;
  author: string;
  email: string;
  ago: string;
};

export type IdeaAdminRow = {
  id: number;
  alias: string;
  name: string;
  pitch: string;
  likeCount: number;
  commentCount: number;
  coverUrl: string | null;
  /** How well its text reads, from 0 to 100. Null while nothing has been scored. */
  score: number | null;
};

/** The editable fields of an idea, as the admin form submits them. */
export type IdeaInput = IdeaSections & {
  alias: string;
  name: string;
  /** Where the idea's app is hosted; /app/{alias} forwards there. Empty while it isn't live. */
  appUrl: string;
  pitch: string;
  summary: string;
  audience: string;
  builtBy: string;
  tags: string[];
  /** The similar solutions to list on its page, and whether that list is settled. */
  similar: SimilarSolutions;
};

export type IdeaEditData = IdeaInput & {
  id: number;
  coverUrl: string | null;
  /** The marks its text got when it was last saved, field by field. */
  scores: IdeaScores;
};

/* ---------------------------------------------------------- scored ideas */

/** What an admin writes in the "Score your idea" dialog. Only the first two are required. */
export type CandidateInput = {
  /** What the idea would do. */
  idea: string;
  /** The problem it solves. */
  problem: string;
  /** Who has the problem. */
  audience: string;
  /** How often it comes up. */
  frequency: string;
  /** How it is handled today. */
  today: string;
  /** Whether to look for evidence on the web as well. */
  web: boolean;
};

/** One part of an idea score. `score` is null when there was nothing to mark it on; `reason` says why, or names the evidence. */
export type IdeaScoreMark = { score: number | null; reason: string };

/** What came back from scoring an idea: the marks, the evidence behind them and how to improve it. */
export type IdeaAssessment = {
  /** The average of the parts that could be marked, out of 100. Null when none could. */
  score: number | null;
  parts: Record<IdeaScorePart, IdeaScoreMark>;
  /** Who the idea would help most. */
  audience: string;
  /** Ways to make it a stronger idea, most valuable first. */
  improvements: string[];
  /** Colleagues who searched the gallery for this problem, newest first. */
  searchers: { name: string; query: string; ago: string }[];
  /** Whether the web was searched. It can be left out, and it can fail. */
  web: "checked" | "skipped" | "failed";
  /** Web pages that show people elsewhere have the problem. */
  sources: { title: string; url: string; shows: string }[];
  /** Ideas already in the gallery that do part of the same job. */
  overlaps: { id: number; alias: string; name: string; note: string }[];
};

/** An idea that has been scored and saved, as the admin screens show it. */
export type Candidate = {
  id: number;
  title: string;
  input: CandidateInput;
  assessment: IdeaAssessment;
  /** Who had it scored. */
  by: string;
  ago: string;
  /** The gallery idea it was turned into, once it has been. */
  idea: { id: number; alias: string; name: string } | null;
};

/**
 * The page text written for a scored idea when it is converted. Only the parts the
 * AI can write from what the admin said; the facts only the team knows (the tools it
 * works with, who decides, what happens to data, the contact) are left to them.
 */
export type IdeaDraft = Pick<
  IdeaInput,
  | "name"
  | "pitch"
  | "summary"
  | "audience"
  | "problem"
  | "outcomes"
  | "howItWorks"
  | "exampleInput"
  | "exampleOutput"
>;
