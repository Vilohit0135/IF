import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin-header";
import { AdminOnly } from "@/components/admin-only";
import { IdeaForm } from "@/components/idea-form";
import { ArrowUpRightIcon } from "@/components/icons";
import { BUTTON_QUIET } from "@/components/ui";
import { aiConfigured } from "@/lib/ai";
import { getIdeaForEdit } from "@/lib/ideas";
import { ideaPath } from "@/lib/paths";

type Params = PageProps<"/admin/ideas/[id]">["params"];

export default function EditIdeaPage(props: PageProps<"/admin/ideas/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" />}>
      <AdminOnly>
        <EditIdea params={props.params} />
      </AdminOnly>
    </Suspense>
  );
}

async function EditIdea({ params }: { params: Params }) {
  const { id } = await params;
  const ideaId = Number(id);
  if (!Number.isInteger(ideaId) || ideaId <= 0) notFound();

  const idea = await getIdeaForEdit(ideaId);
  if (!idea) notFound();

  return (
    <>
      <AdminHeader
        back
        title="Edit idea"
        description={`You're editing ${idea.name}. Changes show in the gallery as soon as you save.`}
      >
        {/* A new tab, so looking at the idea never loses what is typed in the form. */}
        <Link
          href={ideaPath(idea.alias)}
          target="_blank"
          rel="noopener noreferrer"
          className={BUTTON_QUIET}
        >
          View in the gallery
          <ArrowUpRightIcon />
        </Link>
      </AdminHeader>
      <IdeaForm idea={idea} assist={aiConfigured()} />
    </>
  );
}
