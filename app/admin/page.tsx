import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { AdminHeader } from "@/components/admin-header";
import { AdminIdeaList } from "@/components/admin-idea-list";
import { AdminOnly } from "@/components/admin-only";
import { CommentIcon, DeckIcon, HeartIcon, ImageIcon, PlusIcon } from "@/components/icons";
import { ScoreIdeaButton } from "@/components/score-idea";
import { BUTTON_PRIMARY, BUTTON_QUIET, NUMBER } from "@/components/ui";
import { aiConfigured } from "@/lib/ai";
import { listIdeasForAdmin } from "@/lib/ideas";

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminOnly>
        <AdminHeader title="Manage ideas" description="Add, edit or remove what the gallery shows.">
          {/* Scoring an idea needs the AI, so the button is there only when it is set up.
              What gets scored is kept on its own page, /profile/scored. */}
          {aiConfigured() && <ScoreIdeaButton />}
          <Link href="/admin/needs" className={BUTTON_QUIET}>
            Unmet needs
          </Link>
          <Link href="/admin/ideas/new" className={BUTTON_PRIMARY}>
            <PlusIcon />
            New idea
          </Link>
        </AdminHeader>
        <Ideas />
      </AdminOnly>
    </Suspense>
  );
}

async function Ideas() {
  const ideas = await listIdeasForAdmin();

  if (ideas.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-line">
          <DeckIcon width={22} height={22} />
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">No ideas yet</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
          The gallery is empty. Add the first idea and it appears there straight away.
        </p>
        <Link href="/admin/ideas/new" className={`${BUTTON_PRIMARY} mt-5`}>
          <PlusIcon />
          Add the first idea
        </Link>
      </div>
    );
  }

  const likes = ideas.reduce((sum, idea) => sum + idea.likeCount, 0);
  const comments = ideas.reduce((sum, idea) => sum + idea.commentCount, 0);
  const withoutCover = ideas.filter((idea) => idea.coverUrl === null).length;

  return (
    <>
      <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Total icon={<DeckIcon />} label={ideas.length === 1 ? "Idea" : "Ideas"} value={ideas.length} />
        <Total icon={<HeartIcon />} label={likes === 1 ? "Like" : "Likes"} value={likes} />
        <Total
          icon={<CommentIcon />}
          label={comments === 1 ? "Comment" : "Comments"}
          value={comments}
        />
        <Total icon={<ImageIcon />} label="No cover image" value={withoutCover} />
      </dl>
      <AdminIdeaList ideas={ideas} />
    </>
  );
}

/** One of the figures across the top of the page. */
function Total({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-ink/5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-strong">
        {icon}
      </span>
      {/* The figure is shown above its label, and read before it. */}
      <div className="flex min-w-0 flex-col">
        <dt className="order-last truncate text-xs text-subtle">{label}</dt>
        <dd className={`text-2xl leading-tight font-semibold ${NUMBER}`}>
          {value.toLocaleString("en-US")}
        </dd>
      </div>
    </div>
  );
}

/** The page's outline while the session and the ideas load. */
function AdminSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-9 w-56 rounded-lg bg-line" />
          <div className="h-4 w-72 max-w-full rounded bg-accent-soft" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-line" />
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <div key={tile} className="h-[4.625rem] rounded-2xl bg-surface" />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-surface" />
    </div>
  );
}
