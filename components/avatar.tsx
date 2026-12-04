const TINTS = [
  "bg-indigo-100 text-indigo-700",
  "bg-violet-100 text-violet-700",
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
];

/**
 * A person's initials on a tint picked from their name, so it stays stable.
 * "lg" is the big one at the top of the profile.
 */
export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = ((words[0]?.[0] ?? "?") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 997;

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${
        size === "lg" ? "size-14 text-xl" : "size-7 text-[11px]"
      } ${TINTS[hash % TINTS.length]}`}
    >
      {initials}
    </span>
  );
}
