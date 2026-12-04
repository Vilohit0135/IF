"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookmarkIcon, ChartIcon, ShieldIcon, UserIcon } from "./icons";

type Section = { href: string; label: string; icon: ReactNode };

const SECTIONS: Section[] = [
  { href: "/profile", label: "Personal information", icon: <UserIcon /> },
  { href: "/profile/saved", label: "Saved ideas", icon: <BookmarkIcon /> },
  { href: "/profile/security", label: "Security", icon: <ShieldIcon /> },
];

/** The sections only an admin has. They come last, after a divider. */
const ADMIN_SECTIONS: Section[] = [
  { href: "/profile/scored", label: "Scored ideas", icon: <ChartIcon /> },
];

const ITEM =
  "flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors md:h-10";
const RESTING = "text-muted hover:bg-accent-soft/60 hover:text-ink";

/**
 * The profile's sections: a list beside the page, or a row above it on a phone.
 * An admin also gets the scored ideas. (The way back to the admin dashboard is a
 * button at the top of each section's page, not an entry here.)
 */
export function ProfileNav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const row = useRef<HTMLElement>(null);

  // On a phone the row is wider than the screen and scrolls sideways, so bring
  // the current section to the middle of it. On a wide screen there is nothing to scroll.
  useEffect(() => {
    const element = row.current;
    const current = element?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!element || !current) return;
    element.scrollTo({ left: current.offsetLeft - (element.clientWidth - current.offsetWidth) / 2 });
  }, [pathname, admin]);

  const link = (section: Section) => {
    const current = pathname === section.href;
    return (
      <Link
        key={section.href}
        href={section.href}
        aria-current={current ? "page" : undefined}
        className={`${ITEM} ${current ? "bg-accent-soft text-accent-strong" : RESTING}`}
      >
        {section.icon}
        {section.label}
      </Link>
    );
  };

  return (
    <nav
      ref={row}
      aria-label="Profile"
      className="scrollbar-none relative flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 shadow-sm shadow-ink/5 md:flex-col md:rounded-2xl md:p-2"
    >
      {SECTIONS.map(link)}
      {admin && (
        <>
          {/* A line between everyone's sections and the admin's: upright in the row, flat in the list. */}
          <span
            aria-hidden="true"
            className="mx-1 w-px shrink-0 bg-line md:my-1 md:h-px md:w-auto"
          />
          <p className="px-3 pt-1 text-xs font-medium text-subtle max-md:hidden">Admin</p>
          {ADMIN_SECTIONS.map(link)}
        </>
      )}
    </nav>
  );
}
