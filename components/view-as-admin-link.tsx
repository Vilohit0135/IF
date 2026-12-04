"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signInPath } from "@/lib/paths";
import { BUTTON_QUIET } from "./ui";

export function ViewAsAdminLink({
  signedIn,
  className = `${BUTTON_QUIET} whitespace-nowrap`,
  onNavigate,
}: {
  signedIn: boolean;
  className?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <Link
      href={signedIn ? "/admin" : signInPath("/admin")}
      transitionTypes={signedIn ? undefined : ["sign-in-open"]}
      className={className}
      onNavigate={onNavigate}
    >
      View as admin
    </Link>
  );
}
