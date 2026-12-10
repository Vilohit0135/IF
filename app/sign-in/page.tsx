import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import { SignInForm } from "@/components/sign-in-form";
import { getViewer } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in · Idea Factory" };

export default function SignInPage() {
  return (
    <ViewTransition enter={{ "sign-in-open": "sign-in-zoom", default: "none" }} default="none">
      <div className="spotlight sign-in-spotlight">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-14">
          {/* The form reads ?next= from the URL, which is only known per request. */}
          <Suspense fallback={<SignInSkeleton />}>
            <HomeIfSignedIn />
            <SignInForm />
          </Suspense>
          <p className="mt-6 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent-strong"
            >
              <ArrowLeftIcon />
              Back to all ideas
            </Link>
          </p>
        </div>
      </div>
    </ViewTransition>
  );
}

/**
 * Someone already signed in has nothing to do here, for example after pressing
 * Back from an idea's app they signed in to launch. Send them to the home page.
 */
async function HomeIfSignedIn() {
  if (await getViewer()) redirect("/");
  return null;
}

/** The sign-in card's outline, at the same size, while the form loads. */
function SignInSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse overflow-hidden rounded-3xl border border-line bg-surface md:grid md:min-h-[31rem] md:grid-cols-[5fr_6fr]"
    >
      <div className="h-20 bg-line md:h-auto" />
      <div className="flex flex-col justify-center p-6 sm:p-10">
        <div className="mx-auto w-full max-w-sm space-y-4">
          <div className="h-5 w-32 rounded bg-accent-soft" />
          <div className="h-8 w-40 rounded bg-accent-soft" />
          <div className="h-4 w-full rounded bg-accent-soft" />
          <div className="h-11 rounded-lg bg-accent-soft" />
          <div className="h-11 rounded-lg bg-line" />
        </div>
      </div>
    </div>
  );
}
