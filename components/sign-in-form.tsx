"use client";

import { useActionState, useEffect, useId, useState, type ChangeEvent, type ReactNode } from "react";
import { flushSync, useFormStatus } from "react-dom";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { signInAction, type SignInState } from "@/lib/actions/auth";
import {
  CODE_MINUTES,
  EMAIL_PREFIX_MAX_LENGTH,
  EMAIL_PREFIX_PATTERN,
  RESEND_SECONDS,
  SIGN_IN_EMAIL_SUFFIX,
} from "@/lib/auth-rules";
import {
  ArrowRightIcon,
  CheckIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
} from "./icons";
import { IdeaFactoryLogo } from "./idea-factory-logo";
import { BUTTON_PRIMARY, NUMBER } from "./ui";

const INITIAL: SignInState = { step: "email", email: "", error: null, notice: null };
const CODE_LENGTH = 6;
const SUBMIT = `${BUTTON_PRIMARY} h-11 w-full`;
const TEXT_BUTTON = "font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

// What the card says. People sent here from the admin panel get the admin wording.
const EVERYONE = {
  eyebrow: null as string | null,
  title: "We innovate. We build.",
  text: "Sign in to like the tools that help and to tell the teams behind them what to improve.",
  heading: "Sign in",
  prompt: "Enter your work email prefix to receive a 6-digit code.",
};

const ADMINS = {
  eyebrow: "Admin panel",
  title: "Manage what the gallery shows",
  text: "Add, edit, and manage the ideas your team sees in the gallery.",
  heading: "Admin sign in",
  prompt: "Enter your admin email prefix to receive a 6-digit code.",
};

type Copy = typeof EVERYONE;

export function SignInForm() {
  // Next.js keeps recently visited pages alive in the background. Keying on
  // bfcacheId gives each fresh visit an empty form instead of a half-finished one.
  const { bfcacheId } = useRouter();
  return <SignInCard key={bfcacheId} />;
}

function SignInCard() {
  const next = useSearchParams().get("next") ?? "/";
  const forAdmins = next === "/admin" || next.startsWith("/admin/");
  const copy = forAdmins ? ADMINS : EVERYONE;
  const [state, formAction, pending] = useActionState(signInAction, INITIAL);

  return (
    <div className="ascendum-sign-in overflow-hidden rounded-3xl border border-line bg-surface shadow-xl shadow-ink/10 md:grid md:min-h-[31rem] md:grid-cols-[5fr_6fr]">
      <BrandPanel copy={copy} />

      <div className="flex flex-col justify-center p-6 sm:p-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Steps step={state.step} />
            {forAdmins && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-strong ring-1 ring-line">
                <ShieldIcon width={13} height={13} />
                Admin access
              </span>
            )}
          </div>

          {state.step === "email" ? (
            <EmailStep copy={copy} state={state} formAction={formAction} />
          ) : (
            <CodeStep state={state} formAction={formAction} pending={pending} next={next} />
          )}
        </div>
      </div>
    </div>
  );
}

function BrandPanel({ copy }: { copy: Copy }) {
  return (
    <div className="flex flex-col justify-center gap-7 border-b border-line bg-wash p-6 sm:px-10 md:border-r md:border-b-0 md:p-8 lg:p-10">
      <Image
        src="/logo_ascendum_full.svg"
        alt="Ascendum Solutions Pvt Ltd"
        width={315}
        height={48}
        unoptimized
        className="h-auto w-52 max-w-full"
      />

      <div className="max-md:hidden">
        {copy.eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.16em] text-neutral-600 uppercase">
            {copy.eyebrow}
          </p>
        ) : (
          <IdeaFactoryLogo className="block w-24" />
        )}
        <p className="mt-2 max-w-[16ch] text-[2rem] leading-[1.05] font-semibold tracking-[-0.045em] text-balance lg:text-[2.5rem]">
          {copy.title}
        </p>
        <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-neutral-600">{copy.text}</p>
      </div>
    </div>
  );
}

/** Where the person is in the two steps: their email, then the code. */
function Steps({ step }: { step: SignInState["step"] }) {
  const steps = [
    { id: "email", label: "Email" },
    { id: "code", label: "Code" },
  ] as const;

  return (
    <ol className="flex items-center gap-2 text-xs font-medium">
      {steps.map((item, index) => {
        const current = item.id === step;
        const done = item.id === "email" && step === "code";
        return (
          <li
            key={item.id}
            aria-current={current ? "step" : undefined}
            className="flex items-center gap-2"
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`h-px w-7 transition-colors ${step === "code" ? "bg-accent" : "bg-line-strong"}`}
              />
            )}
            <span
              className={`grid size-5 place-items-center rounded-full text-[11px] transition-colors ${NUMBER} ${
                current || done ? "bg-accent text-white" : "bg-line text-muted"
              }`}
            >
              {done ? <CheckIcon width={11} height={11} strokeWidth={3} /> : index + 1}
            </span>
            <span className={current ? "text-ink" : "text-subtle"}>
              {item.label}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function EmailStep({
  copy,
  state,
  formAction,
}: {
  copy: Copy;
  state: SignInState;
  formAction: (formData: FormData) => void;
}) {
  const id = useId();

  return (
    <form action={formAction} className="mt-7">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.heading}</h1>
      <p className="mt-1.5 text-sm text-muted">{copy.prompt}</p>

      <label htmlFor={id} className="mt-6 block text-sm font-medium">
        Work email prefix
      </label>
      <div className={`mt-1.5 flex h-11 items-center overflow-hidden rounded-lg border focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15 ${state.error ? "border-danger/60" : "border-line-strong"}`}>
        <MailIcon aria-hidden="true" className="ml-3 shrink-0 text-subtle" />
        <input
          id={id}
          type="text"
          name="emailPrefix"
          required
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          pattern={EMAIL_PREFIX_PATTERN}
          maxLength={EMAIL_PREFIX_MAX_LENGTH}
          title="Use letters and email punctuation without digits or spaces."
          defaultValue={state.email.slice(0, -SIGN_IN_EMAIL_SUFFIX.length)}
          placeholder="first.last"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? `${id}-domain ${id}-error` : `${id}-domain`}
          className="h-full min-w-0 flex-1 px-2 text-sm placeholder:text-faint focus-visible:outline-none"
        />
        <span id={`${id}-domain`} className="flex h-full shrink-0 items-center border-l border-line bg-wash px-3 text-sm font-medium text-ink">
          {SIGN_IN_EMAIL_SUFFIX}
        </span>
      </div>
      {state.error && (
        <Message id={`${id}-error`} tone="danger">
          {state.error}
        </Message>
      )}

      <SubmitButton intent="request" busyLabel="Sending the code…" className={`${SUBMIT} mt-4`}>
        Email me a code
        <ArrowRightIcon />
      </SubmitButton>

      <p className="mt-5 flex items-center gap-2 text-xs text-subtle">
        <LockIcon width={13} height={13} className="shrink-0" />
        No password needed. The code works for {CODE_MINUTES} minutes.
      </p>
    </form>
  );
}

function CodeStep({
  state,
  formAction,
  pending,
  next,
}: {
  state: SignInState;
  formAction: (formData: FormData) => void;
  pending: boolean;
  next: string;
}) {
  const id = useId();
  const [code, setCode] = useState("");
  // How many codes have gone out. Each one restarts the wait before another can be asked for.
  const [sent, setSent] = useState(0);
  // Every answer from the server starts the code afresh: after a wrong code there
  // is nothing to delete, and after a new one is sent the old digits are no use.
  const [answered, setAnswered] = useState(state);
  if (answered !== state) {
    setAnswered(state);
    setCode("");
    if (!state.error) setSent((count) => count + 1);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    // Pasted codes often arrive as "123 456" or with a trailing full stop.
    const digits = event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    const form = event.target.form;
    if (digits.length < CODE_LENGTH || code.length === CODE_LENGTH || !form) {
      setCode(digits);
      return;
    }
    // The last digit just went in: sign in without waiting for a click. The button
    // has to be enabled first, or the form would be sent without saying what it is for.
    flushSync(() => setCode(digits));
    const submit = form.querySelector<HTMLButtonElement>('button[value="verify"]');
    if (submit && !submit.disabled) form.requestSubmit(submit);
  }

  return (
    <form action={formAction} className="mt-7">
      <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
      <p className="mt-1.5 text-sm text-muted">
        We sent a 6-digit code to{" "}
        <span className="font-medium text-ink [overflow-wrap:anywhere]">{state.email}</span>. It works
        for {CODE_MINUTES} minutes.
      </p>
      <input type="hidden" name="email" value={state.email} />
      <input type="hidden" name="next" value={next} />

      <label htmlFor={id} className="mt-6 block text-sm font-medium">
        Sign-in code
      </label>
      {/* One real field sits invisibly over six boxes that show what is typed into it,
          so typing, pasting and the phone's "code from Messages" all work as usual. */}
      <div className="group relative mt-1.5">
        <div aria-hidden="true" className="flex items-center gap-1.5 sm:gap-2">
          {Array.from({ length: CODE_LENGTH }, (_, index) => {
            const digit = code[index];
            // The box the next digit goes into; the last one once the code is complete.
            const active = index === Math.min(code.length, CODE_LENGTH - 1);
            return (
              <span
                key={index}
                className={`grid h-12 min-w-0 flex-1 place-items-center rounded-lg border bg-surface text-xl font-medium transition-colors ${NUMBER} ${
                  index === CODE_LENGTH / 2 ? "ml-1.5 sm:ml-2" : ""
                } ${state.error && !code ? "border-danger/50" : digit ? "border-line-strong" : "border-line"} ${
                  active
                    ? "group-focus-within:border-accent group-focus-within:ring-2 group-focus-within:ring-accent/20"
                    : ""
                }`}
              >
                {digit ??
                  (active && (
                    <span className="hidden h-5 w-px animate-pulse bg-accent group-focus-within:block" />
                  ))}
              </span>
            );
          })}
        </div>
        <input
          id={id}
          name="code"
          value={code}
          onChange={handleChange}
          // Typing always carries on from the end, which is where the highlighted box is.
          onFocus={(event) => event.target.setSelectionRange(code.length, code.length)}
          onClick={(event) => event.currentTarget.setSelectionRange(code.length, code.length)}
          required
          autoFocus
          readOnly={pending}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern={`\\d{${CODE_LENGTH}}`}
          title="The 6-digit code from the email"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? `${id}-error` : undefined}
          className="absolute inset-0 size-full cursor-text opacity-0"
        />
      </div>

      {state.error && (
        <Message id={`${id}-error`} tone="danger">
          {state.error}
        </Message>
      )}
      {state.notice && <Message tone="success">{state.notice}</Message>}

      <SubmitButton
        intent="verify"
        busyLabel="Signing you in…"
        disabled={code.length < CODE_LENGTH}
        className={`${SUBMIT} mt-4`}
      >
        Sign in
        <ArrowRightIcon />
      </SubmitButton>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <ResendButton key={sent} />
        <button
          type="submit"
          name="intent"
          value="change"
          formNoValidate
          disabled={pending}
          className={`${TEXT_BUTTON} text-muted hover:text-ink`}
        >
          Use a different email
        </button>
      </div>
    </form>
  );
}

/** Asks for a fresh code, once the server's wait since the last one is over. */
function ResendButton() {
  const { pending } = useFormStatus();
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const waiting = secondsLeft > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(
      () => setSecondsLeft((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [waiting]);

  return (
    <button
      type="submit"
      name="intent"
      value="resend"
      formNoValidate
      disabled={waiting || pending}
      className={`${TEXT_BUTTON} ${waiting ? "text-subtle" : "text-accent-strong hover:text-ink"}`}
    >
      {waiting ? (
        <>
          Send a new code in{" "}
          <span className={NUMBER}>
            {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
          </span>
        </>
      ) : (
        "Send a new code"
      )}
    </button>
  );
}

/** A submit button that says which of the form's actions it is, and shows when that one is running. */
function SubmitButton({
  intent,
  busyLabel,
  disabled,
  className,
  children,
}: {
  intent: string;
  busyLabel: string;
  disabled?: boolean;
  className: string;
  children: ReactNode;
}) {
  const status = useFormStatus();
  const busy = status.pending && status.data?.get("intent") === intent;

  return (
    <button
      type="submit"
      name="intent"
      value={intent}
      disabled={status.pending || disabled}
      className={className}
    >
      {busy ? (
        <>
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
          />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

function Message({
  id,
  tone,
  children,
}: {
  id?: string;
  tone: "danger" | "success";
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      role={tone === "danger" ? "alert" : "status"}
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        tone === "danger" ? "bg-danger-soft text-danger" : "bg-success-soft text-success"
      }`}
    >
      {children}
    </p>
  );
}
