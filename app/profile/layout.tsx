import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { ShieldIcon } from "@/components/icons";
import { ProfileNav } from "@/components/profile-nav";
import { getViewer } from "@/lib/auth";

// Each profile page checks for itself that someone is signed in, right where it
// reads their data; this layout only frames the pages.
export default function ProfileLayout({ children }: LayoutProps<"/profile">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-8">
        <aside className="md:sticky md:top-22">
          {/* The session is read per request, so this card streams in. */}
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="mb-3 h-[5.5rem] animate-pulse rounded-2xl bg-surface md:h-[9.5rem]"
              />
            }
          >
            <Identity />
          </Suspense>
          {/* Everyone's sections show at once; an admin's extra ones follow with the session. */}
          <Suspense fallback={<ProfileNav admin={false} />}>
            <Sections />
          </Suspense>
        </aside>
        <div className="mt-6 min-w-0 md:mt-0">{children}</div>
      </div>
    </div>
  );
}

/** The profile's sections, with the admin's own when the viewer is one. */
async function Sections() {
  const viewer = await getViewer();
  return <ProfileNav admin={viewer?.isAdmin ?? false} />;
}

/** Whose profile this is. */
async function Identity() {
  const viewer = await getViewer();
  // Signed out: the page is already on its way to sign-in.
  if (!viewer) return null;

  return (
    <div className="mb-3 flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-ink/5 md:flex-col md:items-start md:p-5">
      <Avatar name={viewer.name} size="lg" />
      <div className="min-w-0 md:w-full">
        <p className="truncate font-semibold tracking-tight">{viewer.name}</p>
        <p className="truncate text-sm text-subtle">{viewer.email}</p>
        {viewer.isAdmin && (
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-strong ring-1 ring-line">
            <ShieldIcon width={12} height={12} />
            Admin
          </span>
        )}
      </div>
    </div>
  );
}
