import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { userAgent } from "next/server";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { CODE_MINUTES, RESEND_SECONDS, SESSION_DAYS } from "./auth-rules";
import { db } from "./db";
import { sendSignInCode } from "./mail";
import { signInPath } from "./paths";

export type Viewer = {
  id: number;
  email: string;
  name: string;
  isAdmin: boolean;
  /** When they first signed in. */
  joinedAt: Date;
  /** The session this request came in on. */
  sessionId: number;
};

const SESSION_COOKIE = "if_session";
const MAX_ATTEMPTS = 5;
const MAX_USER_AGENT_LENGTH = 400;

/* ---------------------------------------------------------------- helpers */

function listFromEnv(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashCode(email: string, code: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set. Add it to .env.local.");
  return createHmac("sha256", secret).update(`${email}:${code}`).digest("hex");
}

/** "dave.miller@corp.com" -> "Dave Miller" */
function nameFromEmail(email: string): string {
  const words = email
    .split("@")[0]
    .split(/[._\-+]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1));
  return words.join(" ") || email;
}

function isAdminEmail(email: string): boolean {
  return listFromEnv("ADMIN_EMAILS").includes(email);
}

/* ---------------------------------------------------------------- session */

/**
 * The signed-in person for this request, or null. Deduplicated per request,
 * so the header and the page can both call it for the cost of one query.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const rows = await db()`
    SELECT u.id, u.email, u.name, u.created_at, s.id AS session_id
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()
  `;
  const user = rows[0];
  if (!user) return null;

  return {
    id: user.id as number,
    email: user.email as string,
    name: user.name as string,
    isAdmin: isAdminEmail(user.email as string),
    joinedAt: user.created_at as Date,
    sessionId: user.session_id as number,
  };
});

/**
 * The signed-in person, for a page that belongs to them. Anyone signed out goes to
 * sign-in and comes back to `next` afterwards.
 */
export async function requireViewer(next: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(signInPath(next));
  return viewer;
}

async function startSession(userId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  // Kept so the profile can say which browser each session belongs to.
  const agent = (await headers()).get("user-agent")?.slice(0, MAX_USER_AGENT_LENGTH) ?? null;
  await db()`
    INSERT INTO sessions (token_hash, user_id, expires_at, user_agent)
    VALUES (${hashToken(token)}, ${userId}, now() + make_interval(days => ${SESSION_DAYS}), ${agent})
  `;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db()`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
  }
  store.delete(SESSION_COOKIE);
}

/* ---------------------------------------------------------------- profile */

export async function renameUser(userId: number, name: string): Promise<void> {
  await db()`UPDATE users SET name = ${name} WHERE id = ${userId}`;
}

export type SessionInfo = {
  id: number;
  /** The session this request came in on. */
  current: boolean;
  /** The browser it was started in, such as "Edge on Windows". */
  device: string;
  /** A phone or tablet, as far as the browser said. */
  handheld: boolean;
  startedAt: Date;
  expiresAt: Date;
};

// Names the parser gives that read oddly on a profile page.
const DEVICE_NAMES: Record<string, string> = {
  "Mobile Safari": "Safari",
  "Samsung Browser": "Samsung Internet",
  "Mac OS": "macOS",
};

function describeDevice(agent: string | null): Pick<SessionInfo, "device" | "handheld"> {
  // Sessions started before browsers were recorded have nothing to describe.
  if (!agent) return { device: "Unknown browser", handheld: false };
  const { browser, os, device } = userAgent({ headers: new Headers({ "user-agent": agent }) });
  const names = [browser.name, os.name]
    .filter((name): name is string => Boolean(name))
    .map((name) => DEVICE_NAMES[name] ?? name);
  return {
    device: names.join(" on ") || "Unknown browser",
    handheld: device.type === "mobile" || device.type === "tablet",
  };
}

/** Everywhere this person is signed in right now: this browser first, then the newest. */
export async function listSessions(viewer: Viewer): Promise<SessionInfo[]> {
  const rows = await db()`
    SELECT id, user_agent, created_at, expires_at
    FROM sessions
    WHERE user_id = ${viewer.id} AND expires_at > now()
    ORDER BY (id = ${viewer.sessionId}) DESC, created_at DESC, id DESC
  `;
  // A session from before browsers were recorded can still be named when it is the one asking.
  const here = (await headers()).get("user-agent");
  return rows.map((row) => {
    const current = row.id === viewer.sessionId;
    const agent = row.user_agent as string | null;
    return {
      id: row.id as number,
      current,
      ...describeDevice(agent ?? (current ? here : null)),
      startedAt: row.created_at as Date,
      expiresAt: row.expires_at as Date,
    };
  });
}

/** Signs this person out of one other browser. Their own sessions only; never the one in use. */
export async function endOtherSession(viewer: Viewer, sessionId: number): Promise<void> {
  await db()`
    DELETE FROM sessions
    WHERE id = ${sessionId} AND user_id = ${viewer.id} AND id <> ${viewer.sessionId}
  `;
}

/** Signs this person out everywhere except the browser they are using. */
export async function endOtherSessions(viewer: Viewer): Promise<void> {
  await db()`DELETE FROM sessions WHERE user_id = ${viewer.id} AND id <> ${viewer.sessionId}`;
}

/* ------------------------------------------------------------ email codes */

export type AuthResult = { ok: true } | { ok: false; error: string };

/** Creates a 6-digit sign-in code for the email and sends it. */
export async function issueSignInCode(email: string): Promise<AuthResult> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");

  // One pending code per email. The WHERE on the update is the resend throttle.
  const stored = await db()`
    INSERT INTO otp_codes (email, code_hash, expires_at, attempts, last_sent_at)
    VALUES (${email}, ${hashCode(email, code)}, now() + make_interval(mins => ${CODE_MINUTES}), 0, now())
    ON CONFLICT (email) DO UPDATE
      SET code_hash = EXCLUDED.code_hash,
          expires_at = EXCLUDED.expires_at,
          attempts = 0,
          last_sent_at = now()
      WHERE otp_codes.last_sent_at < now() - make_interval(secs => ${RESEND_SECONDS})
    RETURNING email
  `;
  if (stored.length === 0) {
    return { ok: false, error: "A code was just sent. Wait a minute before asking for another." };
  }

  const sent = await sendSignInCode(email, code);
  if (!sent.ok) {
    // Drop the unsent code so the person can retry straight away.
    await db()`DELETE FROM otp_codes WHERE email = ${email}`;
    return {
      ok: false,
      error:
        sent.reason === "not-configured"
          ? "Sign-in email isn't set up yet. Ask the Idea Factory admins."
          : "We couldn't send the email. Try again in a moment.",
    };
  }
  return { ok: true };
}

/** Checks a sign-in code and, when it matches, signs the person in. */
export async function verifySignInCode(email: string, code: string): Promise<AuthResult> {
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "Enter the 6-digit code from the email." };
  }

  // Count the attempt first so parallel guesses cannot dodge the limit.
  const pending = await db()`
    UPDATE otp_codes
    SET attempts = attempts + 1
    WHERE email = ${email} AND expires_at > now() AND attempts < ${MAX_ATTEMPTS}
    RETURNING code_hash
  `;
  if (pending.length === 0) {
    return { ok: false, error: "That code has expired or was tried too many times. Request a new one." };
  }

  const expected = Buffer.from(pending[0].code_hash as string, "hex");
  const given = Buffer.from(hashCode(email, code), "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, error: "That code isn't right. Check the email and try again." };
  }

  await db()`DELETE FROM otp_codes WHERE email = ${email}`;

  // The no-op update makes RETURNING give back the existing row's id too.
  const users = await db()`
    INSERT INTO users (email, name)
    VALUES (${email}, ${nameFromEmail(email)})
    ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
    RETURNING id
  `;
  await startSession(users[0].id as number);
  return { ok: true };
}
