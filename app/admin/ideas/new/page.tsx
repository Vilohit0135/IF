import { Suspense } from "react";
import { AdminHeader } from "@/components/admin-header";
import { AdminOnly } from "@/components/admin-only";
import { IdeaForm } from "@/components/idea-form";
import { aiConfigured } from "@/lib/ai";
import { getCandidate } from "@/lib/candidates";

type SearchParams = PageProps<"/admin/ideas/new">["searchParams"];

export default function NewIdeaPage(props: PageProps<"/admin/ideas/new">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" />}>
      <AdminOnly>
        <AdminHeader
          back
          title="New idea"
          description="Fill in what people should know. It appears in the gallery as soon as you save it."
        />
        <NewIdea searchParams={props.searchParams} />
      </AdminOnly>
    </Suspense>
  );
}

/**
 * The empty form, or, when the address says which scored idea it came from
 * (?from=12), the form filled in with the draft written for that idea.
 */
async function NewIdea({ searchParams }: { searchParams: SearchParams }) {
  const from = Number((await searchParams).from);
  const candidate = Number.isInteger(from) && from > 0 ? await getCandidate(from) : null;
  // A scored idea that is already in the gallery is edited there, not added a second time.
  const draft =
    candidate?.draft && !candidate.idea
      ? { candidateId: candidate.id, title: candidate.title, values: candidate.draft }
      : undefined;

  return <IdeaForm assist={aiConfigured()} draft={draft} />;
}
