import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { Avatar } from "./avatar";
import { IdeaFactoryLogo } from "./idea-factory-logo";
import { SignInLink } from "./sign-in-link";
import { BUTTON_PRIMARY } from "./ui";
import { UserMenu } from "./user-menu";
import { ViewAsAdminLink } from "./view-as-admin-link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight sm:gap-4">
          <Image src="/logo_ascendum_full.svg" alt="Ascendum" width={315} height={48} className="h-auto w-24 shrink-0 sm:w-32" />
          <span className="flex border-l border-line-strong pl-2.5 sm:pl-4">
            <IdeaFactoryLogo className="w-20 sm:w-24" />
          </span>
        </Link>
        {/* The session is read per request, so this corner streams in. */}
        <Suspense fallback={<div className="h-9 w-28 rounded-full bg-accent-soft" />}>
          <Account />
        </Suspense>
      </div>
    </header>
  );
}

async function Account() {
  const viewer = await getViewer();

  return (
    <div className="flex shrink-0 items-center gap-2">
      <UserMenu
        account={viewer ? { name: viewer.name, email: viewer.email, admin: viewer.isAdmin } : null}
        avatar={viewer ? <Avatar name={viewer.name} /> : null}
      />
      {!viewer && (
        <div className="hidden sm:block">
          <SignInLink className={BUTTON_PRIMARY}>Sign in</SignInLink>
        </div>
      )}
      <div className="hidden sm:contents">
        <ViewAsAdminLink signedIn={Boolean(viewer)} />
      </div>
    </div>
  );
}
