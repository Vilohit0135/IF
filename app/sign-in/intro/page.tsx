import { Suspense } from "react";
import { requireViewer } from "@/lib/auth";
import { safeNextPath } from "@/lib/paths";
import { SignInIntro } from "@/components/sign-in-intro";

type IntroPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export default function SignInIntroPage({ searchParams }: IntroPageProps) {
  return (
    <div className="sign-in-intro h-dvh w-full overflow-hidden bg-black">
      <span className="sr-only" role="status">Opening Idea Factory</span>
      <Suspense fallback={null}>
        <AuthenticatedIntro searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AuthenticatedIntro({ searchParams }: IntroPageProps) {
  const requested = safeNextPath((await searchParams).next);
  const pathname = new URL(requested, "https://idea-factory.invalid").pathname;
  const next = pathname.replace(/\/$/, "") === "/sign-in/intro" ? "/" : requested;
  await requireViewer(next);

  return <SignInIntro next={next} />;
}
