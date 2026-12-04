// Sign-in limits that the server enforces and the sign-in form and the profile explain.
// They live here, outside the server-only auth code, so all of them read the same numbers.

/** How long a browser stays signed in. */
export const SESSION_DAYS = 30;

/** How long a sign-in code works for. */
export const CODE_MINUTES = 10;

/** How long someone has to wait before asking for another code. */
export const RESEND_SECONDS = 45;

export const SIGN_IN_EMAIL_SUFFIX = "@ascendum.com";
export const EMAIL_PREFIX_MAX_LENGTH = 64;
const EMAIL_ATOM = String.raw`[A-Za-z!#$%&'*+\x2F=?^_\x60\x7B\x7C\x7D~\x2D]+`;
export const EMAIL_PREFIX_PATTERN = String.raw`${EMAIL_ATOM}(?:\.${EMAIL_ATOM})*`;
const emailPrefixPattern = new RegExp(`^(?:${EMAIL_PREFIX_PATTERN})(?![\\s\\S])`);

export function signInEmailFromPrefix(prefix: string): string | null {
  if (prefix.length > EMAIL_PREFIX_MAX_LENGTH || !emailPrefixPattern.test(prefix)) return null;
  return `${prefix.toLowerCase()}${SIGN_IN_EMAIL_SUFFIX}`;
}
