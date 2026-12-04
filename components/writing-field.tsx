"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import {
  LIMITS,
  MIN_SCORED_LENGTH,
  SCORE_PARTS,
  SCORE_PART_LABELS,
  canonText,
  type FieldScore,
  type ScoredField,
} from "@/lib/idea-rules";
import { Field } from "./form-field";
import { SparkIcon } from "./icons";
import { ScoreBadge } from "./score-badge";
import { BUTTON_INLINE as SMALL_BUTTON, FIELD, NUMBER } from "./ui";

/** A field's score, together with the exact text it was given for. */
export type ScoreEntry = {
  text: string;
  score: FieldScore;
  /** The server's seal on the score, sent back when the idea is saved. A score loaded with the idea has none. */
  token: string | null;
};

/** How long after the last keystroke a field's text is sent to be scored. */
const SCORE_DELAY_MS = 1200;

type Answer = { text?: string; score: FieldScore; token: string };

/** Asks the server to score a field's text, or to rewrite it and score the rewrite. */
async function askWriting(
  body: { action: "score" | "rewrite"; field: ScoredField; text: string; name: string; pitch: string },
  signal?: AbortSignal,
): Promise<Answer> {
  const response = await fetch("/admin/writing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const answer = (await response.json().catch(() => null)) as (Partial<Answer> & { error?: string }) | null;
  if (!response.ok || !answer?.score || !answer.token) {
    throw new Error(answer?.error ?? "That didn't work. Try again.");
  }
  return answer as Answer;
}

/** The four marks and the overall one, as a row of small labelled numbers, each coloured by how high it is. */
function Marks({ score, was }: { score: FieldScore; was?: number }) {
  return (
    <>
      {SCORE_PARTS.map((part) => (
        <span key={part}>
          {SCORE_PART_LABELS[part]} <ScoreBadge mark={score[part]} />
        </span>
      ))}
      <span className="font-semibold text-ink">
        Overall <ScoreBadge mark={score.overall} />
      </span>
      {was !== undefined && was !== score.overall && (
        <span className="text-faint">
          was <span className={NUMBER}>{was}</span>
        </span>
      )}
    </>
  );
}

type WritingFieldProps = {
  /** Which part of the idea this is; also the control's name in the form. */
  field: ScoredField;
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  /** How tall the text area is. Leave out for a one-line input. */
  rows?: number;
  placeholder?: string;
  className?: string;
  value: string;
  onValue: (value: string) => void;
  /** The score in hand for this field, whatever text it was given for. */
  entry: ScoreEntry | null;
  onEntry: (entry: ScoreEntry) => void;
  /** The idea the text belongs to, so its relevance can be judged. */
  idea: { name: string; pitch: string };
  /** False while the AI isn't set up; the field then has no score line. */
  assist: boolean;
  /** True while the form is being saved. The save scores what is left, so the field stops asking. */
  paused: boolean;
};

/**
 * A text field of the idea form whose writing is scored. A line above the field
 * shows the marks for what is in it, kept up to date as the text changes, and a
 * button that rewrites the text with AI. A rewrite can be undone.
 */
export function WritingField({
  field,
  label,
  hint,
  error,
  required,
  rows,
  placeholder,
  className,
  value,
  onValue,
  entry,
  onEntry,
  idea,
  assist,
  paused,
}: WritingFieldProps) {
  const marksId = useId();
  // The text a score could not be got for, so the same text isn't asked about in a loop.
  const [failedText, setFailedText] = useState<string | null>(null);
  const [rewriting, setRewriting] = useState(false);
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  // What the last rewrite replaced, and what it put there.
  const [undo, setUndo] = useState<{ value: string; entry: ScoreEntry | null; after: string } | null>(
    null,
  );
  const rewriteRequest = useRef<AbortController | null>(null);

  const text = canonText(value);
  const scoreable = text.length >= MIN_SCORED_LENGTH;
  const fresh = entry !== null && entry.text === text;
  const failed = failedText === text;
  const waiting = assist && !paused && scoreable && !fresh && !failed && !rewriting;
  const canUndo = undo !== null && undo.after === text && !rewriting;

  const requestScore = useEffectEvent(async (signal: AbortSignal) => {
    try {
      const answer = await askWriting({ action: "score", field, text, ...idea }, signal);
      onEntry({ text, score: answer.score, token: answer.token });
    } catch {
      if (!signal.aborted) setFailedText(text);
    }
  });

  // Scores the text once it has stopped changing. A request for text that has since
  // changed is called off, so an old answer can never land on new words.
  useEffect(() => {
    if (!waiting) return;
    const controller = new AbortController();
    const timer = setTimeout(() => requestScore(controller.signal), SCORE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [waiting, text]);

  // A rewrite still on its way when the form is left is called off.
  useEffect(() => () => rewriteRequest.current?.abort(), []);

  async function rewrite() {
    const controller = new AbortController();
    rewriteRequest.current = controller;
    setRewriting(true);
    setRewriteError(null);
    try {
      const answer = await askWriting({ action: "rewrite", field, text, ...idea }, controller.signal);
      const after = canonText(answer.text ?? "");
      if (!after) throw new Error("The rewrite came back empty. Try again.");
      setUndo({ value, entry: fresh ? entry : null, after });
      onEntry({ text: after, score: answer.score, token: answer.token });
      onValue(after);
    } catch (problem) {
      if (!controller.signal.aborted) {
        setRewriteError(problem instanceof Error ? problem.message : "The rewrite didn't work. Try again.");
      }
    } finally {
      setRewriting(false);
    }
  }

  function undoRewrite() {
    if (!undo) return;
    if (undo.entry) onEntry(undo.entry);
    onValue(undo.value);
    setUndo(null);
  }

  let status: ReactNode;
  if (rewriteError) {
    status = (
      <span role="alert" className="text-danger">
        {rewriteError}
      </span>
    );
  } else if (!scoreable) {
    status = <span className="text-faint">{text ? "Keep writing to get a score." : "Scores appear as you write."}</span>;
  } else if (failed) {
    status = <span className="text-danger">Couldn&apos;t score this just now.</span>;
  } else if (entry) {
    // While newer text is being scored, the last marks stay in view, dimmed.
    status = (
      <>
        <span className={`contents ${fresh ? "" : "*:opacity-50"}`}>
          <Marks score={entry.score} was={canUndo ? undo?.entry?.score.overall : undefined} />
        </span>
        {!fresh && <span className="animate-pulse text-faint">{rewriting ? "Rewriting…" : "Updating…"}</span>}
      </>
    );
  } else {
    status = <span className="animate-pulse text-faint">{rewriting ? "Rewriting…" : "Scoring…"}</span>;
  }

  const line = (
    // The marks and the buttons wrap as one row, so on a narrow screen the buttons
    // share the last line of marks instead of taking a line of their own.
    <div className="mt-1 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-subtle">
      <p id={marksId} className="contents">
        {status}
      </p>
      <span className="ml-auto flex items-center">
        {failed && !rewriteError && (
          <button type="button" onClick={() => setFailedText(null)} className={SMALL_BUTTON}>
            Try again
          </button>
        )}
        {canUndo && (
          <button type="button" onClick={undoRewrite} className={SMALL_BUTTON}>
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={rewrite}
          disabled={!scoreable || rewriting || paused}
          className={SMALL_BUTTON}
        >
          <SparkIcon
            width={13}
            height={13}
            className={rewriting ? "animate-spin motion-reduce:animate-none" : undefined}
          />
          {rewriting ? "Rewriting…" : "Rewrite with AI"}
        </button>
      </span>
    </div>
  );

  const control = {
    name: field,
    required,
    maxLength: LIMITS[field],
    value,
    placeholder,
    // The text is held still while its rewrite is on the way.
    readOnly: rewriting,
    "aria-busy": rewriting || undefined,
    className: `${FIELD} ${assist ? "mt-1" : "mt-1.5"} aria-invalid:border-danger/60 read-only:bg-wash`,
  };

  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      used={value.length}
      max={LIMITS[field]}
      above={assist ? line : undefined}
      aboveId={marksId}
      className={className}
    >
      {(a11y) =>
        rows === undefined ? (
          <input {...a11y} {...control} onChange={(event) => onValue(event.target.value)} />
        ) : (
          <textarea
            {...a11y}
            {...control}
            rows={rows}
            onChange={(event) => onValue(event.target.value)}
          />
        )
      }
    </Field>
  );
}
