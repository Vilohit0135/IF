/**
 * Accepts only same-site paths ("/app/foo"), so a crafted ?next= value cannot
 * send someone to another website after they sign in.
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  if ([...value].some((character) => character.charCodeAt(0) < 32)) return "/";
  return value;
}

export function signInPath(next: string): string {
  return `/sign-in?next=${encodeURIComponent(next)}`;
}

/** An idea's details page: what it does and who it's for. */
export function ideaPath(alias: string): string {
  return `/app/${alias}/details`;
}

/** Where an idea's app runs. The Launch buttons open it. */
export function appPath(alias: string): string {
  return `/app/${alias}`;
}
