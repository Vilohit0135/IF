import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LaunchScreen } from "@/components/launch-screen";
import { BUTTON_PRIMARY } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { isWebLink } from "@/lib/idea-rules";
import { getIdeaLaunch } from "@/lib/ideas";
import { appPath, ideaPath, signInPath } from "@/lib/paths";

type Params = PageProps<"/app/[alias]">["params"];

/*
 * The address the Launch buttons open. Launching needs sign-in: someone signed out
 * is sent to sign in and comes straight back here. An idea's app is hosted on its
 * own, and the admin form keeps its link: this page shows the launch screen and
 * forwards there. An idea without a link yet gets a short note instead.
 */
export default function LaunchPage(props: PageProps<"/app/[alias]">) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
      <Suspense fallback={<LaunchScreen />}>
        <Launch params={props.params} />
      </Suspense>
    </div>
  );
}

async function Launch({ params }: { params: Params }) {
  const { alias } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(signInPath(appPath(alias)));

  const idea = await getIdeaLaunch(alias);
  if (!idea) notFound();
  // The form only saves web links; checked again because this sends people off the site.
  if (isWebLink(idea.appUrl)) {
    return (
      <>
        <title>{`Opening ${idea.name} · Idea Factory`}</title>
        <LaunchScreen name={idea.name} url={idea.appUrl} />
      </>
    );
  }

  return (
    <>
      <title>{`${idea.name} · Idea Factory`}</title>
      <h1 className="text-2xl font-semibold tracking-tight">{idea.name} isn&apos;t ready to launch yet</h1>
      <p className="mt-2 text-muted">Its app hasn&apos;t been added. Once it is, Launch opens it.</p>
      <Link href={ideaPath(idea.alias)} className={`${BUTTON_PRIMARY} mt-6`}>
        See the details
      </Link>
    </>
  );
}
