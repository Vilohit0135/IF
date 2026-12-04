"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CANDIDATE_LIMITS,
  MIN_CANDIDATE_TEXT,
  SCORING_STEPS,
  type ScoringStep,
} from "@/lib/candidate-rules";
import type { Candidate, CandidateInput } from "@/lib/types";
import { AssessmentView } from "./assessment-view";
import { ConvertButton } from "./convert-button";
import { CheckIcon, SparkIcon } from "./icons";
import { Modal } from "./modal";
import { BUTTON_PRIMARY, BUTTON_QUIET, FIELD, NUMBER } from "./ui";

/** What each step of a run is doing, as the dialog says it while it waits. */
const STEP_LABELS: Record<ScoringStep, string> = {
  history: "Reading what colleagues searched for and what the gallery already has",
  web: "Looking for evidence on the web",
  weighing: "Weighing the evidence",
  saving: "Saving the result",
};

type Run =
  | { phase: "form" }
  /** `step` is null until the server reports the first one. */
  | { phase: "running"; step: ScoringStep | null }
  | { phase: "done"; candidate: Candidate };

const BLANK: CandidateInput = {
  idea: "",
  problem: "",
  audience: "",
  frequency: "",
  today: "",
  web: true,
};

/**
 * The button that opens the "Score your idea" dialog. Given a `problem` (a search
 * that found nothing, say) it reads "Score an idea for this" and the dialog opens
 * with that problem filled in.
 */
export function ScoreIdeaButton({ problem }: { problem?: string }) {
  const [open, setOpen] = useState(false);

  // Next.js keeps this page alive in the background after a navigation. The dialog
  // is closed as the page is put away, so coming back never finds it still open.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <>
      {problem === undefined ? (
        <button type="button" onClick={() => setOpen(true)} className={BUTTON_QUIET}>
          <SparkIcon />
          Score your idea
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-accent-strong hover:text-ink"
        >
          <SparkIcon width={13} height={13} />
          Score an idea for this
        </button>
      )}
      {/* Rendered only while open, so every opening starts clean and a closed one costs nothing. */}
      {open && <ScoreIdeaDialog problem={problem ?? ""} onClose={() => setOpen(false)} />}
    </>
  );
}

function ScoreIdeaDialog({ problem, onClose }: { problem: string; onClose: () => void }) {
  const router = useRouter();
  const formId = useId();
  const [values, setValues] = useState<CandidateInput>({ ...BLANK, problem });
  const [run, setRun] = useState<Run>({ phase: "form" });
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  // A run still going when the dialog is closed is called off; nothing is saved.
  useEffect(() => () => request.current?.abort(), []);

  function set(key: Exclude<keyof CandidateInput, "web">) {
    return (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value }));
  }

  async function score(event: FormEvent) {
    event.preventDefault();
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setRun({ phase: "running", step: null });

    try {
      const response = await fetch("/admin/score-idea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const answer = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(answer?.error ?? "The idea couldn't be scored just now. Try again.");
      }

      // The answer arrives a line at a time: each step as it starts, then the result.
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        pending += value;
        let end: number;
        while ((end = pending.indexOf("\n")) !== -1) {
          const line = pending.slice(0, end).trim();
          pending = pending.slice(end + 1);
          if (!line) continue;
          const message = JSON.parse(line) as {
            step?: ScoringStep;
            candidate?: Candidate;
            error?: string;
          };
          if (message.error) throw new Error(message.error);
          if (message.step) setRun({ phase: "running", step: message.step });
          if (message.candidate) {
            setRun({ phase: "done", candidate: message.candidate });
            // On the Scored ideas page, the list behind the dialog now has one more.
            router.refresh();
            return;
          }
        }
      }
      throw new Error("The connection closed before the result arrived. Try again.");
    } catch (problem) {
      setRun({ phase: "form" });
      if (!controller.signal.aborted) {
        setError(problem instanceof Error ? problem.message : "Something went wrong. Try again.");
      }
    }
  }

  if (run.phase === "done") {
    return (
      <Modal
        title={run.candidate.title}
        subtitle={
          <>
            Scored and saved. It is kept under{" "}
            {/* Closing first matters on the Scored ideas page itself, where the link leads nowhere new. */}
            <Link
              href="/profile/scored"
              onClick={onClose}
              className="font-medium text-accent-strong underline underline-offset-2 hover:text-ink"
            >
              Scored ideas
            </Link>{" "}
            in your profile.
          </>
        }
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setValues(BLANK);
                setRun({ phase: "form" });
              }}
              className={BUTTON_QUIET}
            >
              Score another idea
            </button>
            <div className="ml-auto">
              <ConvertButton candidate={run.candidate} />
            </div>
          </>
        }
      >
        <AssessmentView candidate={run.candidate} />
      </Modal>
    );
  }

  if (run.phase === "running") {
    const steps = SCORING_STEPS.filter((step) => step !== "web" || values.web);
    const at = run.step === null ? -1 : steps.indexOf(run.step);
    return (
      <Modal
        title="Scoring your idea"
        subtitle="This can take up to a minute. Keep this window open."
        locked
        onClose={onClose}
        footer={
          <button
            type="button"
            onClick={() => request.current?.abort()}
            className={`${BUTTON_QUIET} ml-auto`}
          >
            Stop
          </button>
        }
      >
        <ol aria-live="polite" className="space-y-3 py-2">
          {steps.map((step, index) => (
            <li key={step} className="flex items-center gap-3 text-sm">
              {index < at ? (
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                  <CheckIcon width={14} height={14} />
                </span>
              ) : index === at ? (
                <span className="grid size-6 shrink-0 place-items-center">
                  <span className="size-4 animate-spin rounded-full border-2 border-accent/25 border-t-accent motion-reduce:animate-none" />
                </span>
              ) : (
                <span className="grid size-6 shrink-0 place-items-center">
                  <span className="size-1.5 rounded-full bg-line-strong" />
                </span>
              )}
              <span className={index === at ? "font-medium" : index < at ? "text-muted" : "text-faint"}>
                {STEP_LABELS[step]}
                {index < at && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          ))}
        </ol>
      </Modal>
    );
  }

  const label = "block text-sm font-medium";
  const hint = "mt-1 text-xs text-subtle";
  return (
    <Modal
      title="Score your idea"
      subtitle="Find out whether an idea is worth building before you add it to the gallery."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${BUTTON_QUIET} ml-auto`}>
            Cancel
          </button>
          <button type="submit" form={formId} className={BUTTON_PRIMARY}>
            <SparkIcon />
            Score this idea
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={score} className="space-y-5">
        {error && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={`${formId}-idea`} className={label}>
              Your idea <span aria-hidden="true" className="text-danger">*</span>
            </label>
            <span aria-hidden="true" className={`text-xs text-faint ${NUMBER}`}>
              {values.idea.length}/{CANDIDATE_LIMITS.idea}
            </span>
          </div>
          <textarea
            id={`${formId}-idea`}
            data-autofocus
            required
            rows={4}
            minLength={MIN_CANDIDATE_TEXT}
            maxLength={CANDIDATE_LIMITS.idea}
            value={values.idea}
            onChange={set("idea")}
            placeholder="A tool that reads an incoming invoice, matches it to its purchase order and queues only the mismatches for a person."
            className={`${FIELD} mt-1.5`}
          />
          <p className={hint}>What it would do, and how someone would use it. A few sentences.</p>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={`${formId}-problem`} className={label}>
              The problem it solves <span aria-hidden="true" className="text-danger">*</span>
            </label>
            <span aria-hidden="true" className={`text-xs text-faint ${NUMBER}`}>
              {values.problem.length}/{CANDIDATE_LIMITS.problem}
            </span>
          </div>
          <textarea
            id={`${formId}-problem`}
            required
            rows={3}
            minLength={MIN_CANDIDATE_TEXT}
            maxLength={CANDIDATE_LIMITS.problem}
            value={values.problem}
            onChange={set("problem")}
            placeholder="Accounts payable checks every invoice against its purchase order by hand, and small mismatches slip through."
            className={`${FIELD} mt-1.5`}
          />
        </div>

        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-medium">
            Three facts that sharpen the score{" "}
            <span className="font-normal text-subtle">(optional)</span>
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-audience`} className={label}>
                Who has this problem?
              </label>
              <input
                id={`${formId}-audience`}
                maxLength={CANDIDATE_LIMITS.audience}
                value={values.audience}
                onChange={set("audience")}
                placeholder="Accounts payable, about 12 people"
                className={`${FIELD} mt-1.5`}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-frequency`} className={label}>
                How often does it come up?
              </label>
              <input
                id={`${formId}-frequency`}
                maxLength={CANDIDATE_LIMITS.frequency}
                value={values.frequency}
                onChange={set("frequency")}
                placeholder="About 400 invoices every month"
                className={`${FIELD} mt-1.5`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor={`${formId}-today`} className={label}>
                How is it handled today?
              </label>
              <input
                id={`${formId}-today`}
                maxLength={CANDIDATE_LIMITS.today}
                value={values.today}
                onChange={set("today")}
                placeholder="By hand, about three minutes an invoice"
                className={`${FIELD} mt-1.5`}
              />
            </div>
          </div>
          <p className={`${hint} mt-3`}>
            Left blank, the score for how much the idea helps stays cautious: it can&apos;t assume
            the best case.
          </p>
        </fieldset>

        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={values.web}
            onChange={(event) => setValues((current) => ({ ...current, web: event.target.checked }))}
            className="mt-0.5 size-4 accent-accent"
          />
          <span>
            <span className="font-medium">Also look for evidence on the web</span>
            <span className="block text-xs text-subtle">
              Finds pages where people describe this problem. It adds up to half a minute.
            </span>
          </span>
        </label>

        <p className="text-xs text-subtle">
          What you write is sent to the AI model, and with the web search on, search phrases based on
          the problem go to a web search service. Leave out anything confidential.
        </p>
      </form>
    </Modal>
  );
}
