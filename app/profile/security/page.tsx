import type { Metadata } from "next";
import { Suspense } from "react";
import { FormButton } from "@/components/form-button";
import { MailIcon, MonitorIcon, PhoneIcon } from "@/components/icons";
import { formatDate, ProfileHeader, ProfilePanel, ProfileSkeleton } from "@/components/profile-ui";
import { BUTTON_QUIET, NUMBER } from "@/components/ui";
import { signOutOtherSessionsAction, signOutSessionAction } from "@/lib/actions/profile";
import { listSessions, requireViewer } from "@/lib/auth";
import { CODE_MINUTES, SESSION_DAYS } from "@/lib/auth-rules";

export const metadata: Metadata = { title: "Security · Idea Factory" };

const ICON_BOX =
  "grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong";
const BADGE = "rounded-full px-2 py-0.5 text-[11px] font-medium";

export default function SecurityPage() {
  return (
    <>
      <ProfileHeader title="Security" description="How you sign in, and where you're signed in." />
      <Suspense fallback={<ProfileSkeleton />}>
        <Security />
      </Suspense>
    </>
  );
}

async function Security() {
  const viewer = await requireViewer("/profile/security");
  const sessions = await listSessions(viewer);
  const others = sessions.filter((session) => !session.current).length;

  return (
    <div className="space-y-5">
      <ProfilePanel title="Sign-in method" description="How Idea Factory knows it's you.">
        <div className="flex items-start gap-3.5 p-5 sm:p-6">
          <span className={ICON_BOX}>
            <MailIcon />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              A code by email
              <span className={`${BADGE} bg-success-soft text-success`}>No password</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              Each time you sign in, we email a 6-digit code to{" "}
              <span className="font-medium text-ink [overflow-wrap:anywhere]">{viewer.email}</span>.
              A code works once and for {CODE_MINUTES} minutes, so there is no password to
              remember, reuse or lose.
            </p>
          </div>
        </div>
      </ProfilePanel>

      <ProfilePanel
        title="Where you're signed in"
        description={`A browser stays signed in for ${SESSION_DAYS} days. Sign out of any you don't recognise or no longer use.`}
      >
        <ul className="divide-y divide-line">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex flex-wrap items-center gap-x-3.5 gap-y-3 px-5 py-4 sm:px-6"
            >
              <span className={ICON_BOX}>{session.handheld ? <PhoneIcon /> : <MonitorIcon />}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {session.device}
                  {session.current && (
                    <span className={`${BADGE} bg-accent-soft text-accent-strong ring-1 ring-line`}>
                      This browser
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-subtle">
                  Signed in {formatDate(session.startedAt)} · stays signed in until{" "}
                  {formatDate(session.expiresAt)}
                </p>
              </div>
              {/* To leave the browser in use, there is Sign out in the menu at the top. */}
              {!session.current && (
                <form action={signOutSessionAction}>
                  <input type="hidden" name="sessionId" value={session.id} />
                  <FormButton
                    busyLabel="Signing out…"
                    aria-label={`Sign out of ${session.device}, signed in ${formatDate(session.startedAt)}`}
                    className={BUTTON_QUIET}
                  >
                    Sign out
                  </FormButton>
                </form>
              )}
            </li>
          ))}
        </ul>

        {others > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 sm:px-6">
            <p className="text-sm text-muted">
              Signed in on <span className={`font-medium text-ink ${NUMBER}`}>{others}</span> other{" "}
              {others === 1 ? "browser" : "browsers"}.
            </p>
            <form action={signOutOtherSessionsAction}>
              <FormButton busyLabel="Signing out…" className={BUTTON_QUIET}>
                Sign out everywhere else
              </FormButton>
            </form>
          </div>
        )}
      </ProfilePanel>
    </div>
  );
}
