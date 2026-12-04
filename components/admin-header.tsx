import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "./icons";

/**
 * The top of an admin page: where you are, what the page is for, and its main
 * actions (passed as children). Inner pages set `back` to link to the idea list.
 */
export function AdminHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description: string;
  back?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link
          href="/admin"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent-strong"
        >
          <ArrowLeftIcon />
          Manage ideas
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
