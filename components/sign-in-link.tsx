"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signInPath } from "@/lib/paths";

/** Links to sign-in and brings the person back to the page they were on. */
export function SignInLink({ className, children, onNavigate }: { className?: string; children: ReactNode; onNavigate?: () => void }) {
  const pathname = usePathname();
  const next = pathname.startsWith("/sign-in") ? "/" : pathname;
  return (
    <Link href={signInPath(next)} className={className} transitionTypes={["sign-in-open"]} onNavigate={onNavigate}>
      {children}
    </Link>
  );
}
