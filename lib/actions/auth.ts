"use server";

import { redirect } from "next/navigation";
import { endSession, issueSignInCode, verifySignInCode } from "@/lib/auth";
import { SIGN_IN_EMAIL_SUFFIX, signInEmailFromPrefix } from "@/lib/auth-rules";
import { safeNextPath, signInPath } from "@/lib/paths";

export type SignInState = {
  step: "email" | "code";
  email: string;
  error: string | null;
  /** Shown after a new code is sent. */
  notice: string | null;
};

/**
 * Drives the two-step sign-in form. The submit button's `intent` says what to do:
 * "request" emails a code, "resend" emails a fresh one, "verify" checks the code
 * and signs in, and "change" goes back to the email step.
 */
export async function signInAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const intent = String(formData.get("intent") ?? "request");
  if (intent === "change") {
    return { step: "email", email: "", error: null, notice: null };
  }

  const followUp = intent === "verify" || intent === "resend";
  const typed = String(formData.get(followUp ? "email" : "emailPrefix") ?? "");
  const prefix = followUp ? typed.slice(0, -SIGN_IN_EMAIL_SUFFIX.length) : typed;
  const email = followUp && !typed.endsWith(SIGN_IN_EMAIL_SUFFIX)
    ? null
    : signInEmailFromPrefix(prefix);
  if (!email) {
    return {
      step: "email",
      email: "",
      error: `Enter a valid email prefix for ${SIGN_IN_EMAIL_SUFFIX}.`,
      notice: null,
    };
  }

  if (intent === "verify") {
    const code = String(formData.get("code") ?? "").replace(/\s+/g, "");
    const result = await verifySignInCode(email, code);
    if (!result.ok) {
      return { step: "code", email, error: result.error, notice: null };
    }
    const next = safeNextPath(formData.get("next"));
    redirect(`/sign-in/intro?next=${encodeURIComponent(next)}`);
  }

  const resend = intent === "resend";
  const result = await issueSignInCode(email);
  if (!result.ok) {
    return { step: resend ? "code" : "email", email, error: result.error, notice: null };
  }
  return { step: "code", email, error: null, notice: resend ? "A new code is on its way." : null };
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

/**
 * Signs out and goes straight to sign-in, for someone who needs a different
 * account. The form's `next` field says where to land after signing in again.
 */
export async function switchAccountAction(formData: FormData): Promise<void> {
  await endSession();
  redirect(signInPath(safeNextPath(formData.get("next"))));
}
