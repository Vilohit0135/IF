"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { signOutAction } from "@/lib/actions/auth";
import { BookmarkIcon, ChartIcon, SignOutIcon, UserIcon } from "./icons";
import { SignInLink } from "./sign-in-link";
import { ViewAsAdminLink } from "./view-as-admin-link";

const MENU_ITEM =
  "flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-muted transition-colors hover:bg-accent-soft hover:text-ink";

/**
 * The header account menu opens from the avatar on desktop and a hamburger on mobile.
 */
export function UserMenu({
  account,
  avatar,
}: {
  account: { name: string; email: string; admin: boolean } | null;
  /** The person's avatar, rendered by the server. */
  avatar: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // While open, a click anywhere else or the Escape key closes it.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root} className={account ? "sm:relative" : "sm:hidden"}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={account ? `Account menu for ${account.name}` : "Account menu"}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-medium transition-colors hover:border-accent/40 max-sm:w-9 sm:py-1 sm:pr-3 sm:pl-1"
      >
        <svg className="sm:hidden" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <span className="hidden sm:inline-flex">{avatar}</span>
        <span className="hidden max-w-40 truncate sm:inline">{account?.name}</span>
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`hidden text-subtle transition-transform sm:block ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute right-4 z-40 mt-2 w-60 animate-rise overflow-hidden rounded-xl border border-line bg-surface shadow-lg shadow-ink/10 max-sm:top-full sm:right-0 motion-reduce:animate-none"
      >
        {account ? (
          <>
            <div className="border-b border-line px-4 py-3">
              <p className="truncate text-sm font-semibold">{account.name}</p>
              <p className="truncate text-xs text-subtle">{account.email}</p>
            </div>
            {/* Following a link closes the panel: the header stays put from page to page. */}
            <nav aria-label="Your account" className="border-b border-line p-1">
              <Link href="/profile" onClick={() => setOpen(false)} className={MENU_ITEM}>
                <UserIcon />
                Your profile
              </Link>
              <Link href="/profile/saved" onClick={() => setOpen(false)} className={MENU_ITEM}>
                <BookmarkIcon />
                Saved ideas
              </Link>
            </nav>
            {account.admin && (
              <nav aria-label="Admin" className="border-b border-line p-1">
                <Link href="/profile/scored" onClick={() => setOpen(false)} className={MENU_ITEM}>
                  <ChartIcon />
                  Scored ideas
                </Link>
              </nav>
            )}
            <form action={signOutAction} className="p-1">
              <button type="submit" className={MENU_ITEM}>
                <SignOutIcon />
                Sign out
              </button>
            </form>
          </>
        ) : (
          <nav aria-label="Your account" className="p-1">
            <SignInLink className={MENU_ITEM} onNavigate={() => setOpen(false)}>
              <UserIcon />
              Sign in
            </SignInLink>
          </nav>
        )}
        <ViewAsAdminLink
          signedIn={Boolean(account)}
          className={`${MENU_ITEM} sm:hidden`}
          onNavigate={() => setOpen(false)}
        />
      </div>
    </div>
  );
}
