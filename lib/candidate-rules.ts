// The rules for scoring an idea before it is built: what the admin is asked, how
// long each answer can be, and what the idea is marked on. The server enforces them
// and the dialog explains them, so they live outside the server-only code.
//
// This is the "idea score": whether an idea is worth building. It is a different
// thing from the "writing score" in lib/idea-rules.ts, which marks how well a
// finished idea's page reads.

/** The longest each answer in the "Score your idea" dialog can be, in characters. */
export const CANDIDATE_LIMITS = {
  idea: 1500,
  problem: 1000,
  audience: 200,
  frequency: 200,
  today: 300,
} as const;

/** The idea and its problem each need at least this much text to be weighed. */
export const MIN_CANDIDATE_TEXT = 20;

/** How many ideas one admin can have scored in an hour. Each run calls the AI model and, usually, a web search. */
export const CANDIDATES_PER_HOUR = 20;

/** What an idea is marked on, in the order the result shows it. */
export const IDEA_SCORE_PARTS = ["here", "elsewhere", "helps", "newness"] as const;
export type IdeaScorePart = (typeof IDEA_SCORE_PARTS)[number];

export const IDEA_SCORE_PART_LABELS: Record<IdeaScorePart, string> = {
  here: "Demand here",
  elsewhere: "Demand elsewhere",
  helps: "How much it helps",
  newness: "How new it is",
};

/** The steps of a scoring run, in order, as the dialog reports them. */
export const SCORING_STEPS = ["history", "web", "weighing", "saving"] as const;
export type ScoringStep = (typeof SCORING_STEPS)[number];
