// Class names shared across the app, so buttons, pills and fields are the same
// size and colour wherever they appear.

const BUTTON =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:opacity-60";

/** The main action in a view: Launch, Post, Save. */
export const BUTTON_PRIMARY = `${BUTTON} bg-accent text-white hover:bg-accent-strong`;

/** A secondary action that sits next to a primary one. */
export const BUTTON_QUIET = `${BUTTON} border border-line-strong bg-surface text-accent-strong hover:bg-accent-soft`;

/** An action that destroys something, such as the final Delete in a confirmation. */
export const BUTTON_DANGER = `${BUTTON} bg-danger text-white hover:bg-danger/90`;

/** A small text button on a form field's own line: Rewrite with AI, Undo, Search the web. */
export const BUTTON_INLINE =
  "inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-accent-strong transition-colors hover:bg-accent-soft disabled:pointer-events-none disabled:opacity-50";

/** A square button that holds only an icon. Give it an aria-label. */
export const ICON_BUTTON =
  "grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-accent-soft hover:text-accent-strong disabled:opacity-60";

/** Small bordered controls: like, comment count, share. */
export const PILL =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-accent/40 hover:text-accent-strong";

/** Text inputs and text areas. Focus shows as a coloured border with a soft glow, not the page's outline ring. */
export const FIELD =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm transition-shadow placeholder:text-faint focus:border-accent focus:ring-3 focus:ring-accent/15 focus-visible:outline-hidden";

/** Counts and other figures: the one place the monospace font is used. */
export const NUMBER = "font-mono tabular-nums";

/*
 * How a writing score is coloured: green when it is high, yellow when moderate and red
 * when low (see scoreBand in lib/idea-rules). TEXT is for a bare number, BADGE for a
 * number on a tinted chip, FILL for a bar or a dot and TRACK for the groove a bar runs in.
 */
export const SCORE_TEXT = {
  high: "text-success",
  moderate: "text-warning",
  low: "text-danger",
} as const;
export const SCORE_BADGE = {
  high: "bg-score-high/12 text-success",
  moderate: "bg-score-moderate/25 text-warning",
  low: "bg-score-low/12 text-danger",
} as const;
export const SCORE_FILL = {
  high: "bg-score-high",
  moderate: "bg-score-moderate",
  low: "bg-score-low",
} as const;
export const SCORE_TRACK = {
  high: "bg-score-high/15",
  moderate: "bg-score-moderate/25",
  low: "bg-score-low/15",
} as const;
