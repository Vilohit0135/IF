import "server-only";
import nodemailer from "nodemailer";

export type SendResult = { ok: true } | { ok: false; reason: "not-configured" | "failed" };

/**
 * Emails a sign-in code. Without SMTP settings, `next dev` prints the code in
 * the terminal so sign-in can be tried locally; production refuses instead of
 * leaking codes into logs.
 */
export async function sendSignInCode(email: string, code: string): Promise<SendResult> {
  const host = process.env.SMTP_HOST;

  if (!host) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[idea-factory] Sign-in code for ${email}: ${code}\n`);
      return { ok: true };
    }
    console.error("[idea-factory] SMTP_HOST is not set, so sign-in codes cannot be emailed.");
    return { ok: false, reason: "not-configured" };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
      : undefined,
  });

  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || "Idea Factory <no-reply@localhost>",
      to: email,
      subject: `${code} is your Idea Factory sign-in code`,
      text: `Your Idea Factory sign-in code is ${code}.\n\nIt expires in 10 minutes. If you didn't ask for it, you can ignore this email.`,
      html: `<p>Your Idea Factory sign-in code is:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
<p>It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</p>`,
    });
    return { ok: true };
  } catch (error) {
    console.error("[idea-factory] Could not send the sign-in email:", error);
    return { ok: false, reason: "failed" };
  }
}
