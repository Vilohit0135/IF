import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { switchAccountAction } from "@/lib/actions/auth";
import { getViewer } from "@/lib/auth";
import { signInPath } from "@/lib/paths";
import { ShieldIcon } from "./icons";
import { BUTTON_PRIMARY, BUTTON_QUIET } from "./ui";

/**
 * Shows its children only to people listed in ADMIN_EMAILS. Signed-out visitors
 * go to sign-in; everyone else gets a short notice. This keeps the screens out
 * of sight; every admin action re-checks the viewer on its own.
 *
 * Reads the session, so render it inside a <Suspense> boundary.
 */
export async function AdminOnly({
  next = "/admin",
  children,
}: {
  /** Where to come back to after signing in. */
  next?: string;
  children: ReactNode;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect(signInPath(next));

  if (!viewer.isAdmin) {
    return (
      <div className="mx-auto max-w-md py-10 sm:py-16">
        <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-xl shadow-ink/10">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-line">
            <ShieldIcon width={22} height={22} />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">Admins only</h1>
          <p className="mt-2 text-sm text-muted">
            You&apos;re signed in as{" "}
            <span className="font-medium text-ink [overflow-wrap:anywhere]">{viewer.email}</span>,
            which isn&apos;t on the Idea Factory admin list.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Link href="/" className={`${BUTTON_PRIMARY} h-11`}>
              Back to all ideas
            </Link>
            {/* Signs this account out and returns here after signing in with another one. */}
            <form action={switchAccountAction}>
              <input type="hidden" name="next" value={next} />
              <button type="submit" className={`${BUTTON_QUIET} h-11 w-full`}>
                Sign in with an admin email
              </button>
            </form>
          </div>
          <p className="mt-5 text-xs text-subtle">
            Need access? Ask an Idea Factory admin to add your email.
          </p>
        </div>
      </div>
    );
  }
  return children;
}
