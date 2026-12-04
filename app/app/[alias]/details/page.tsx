import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentForm } from "@/components/comment-form";
import { CommentItem } from "@/components/comment-item";
import { Cover } from "@/components/cover";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CommentIcon,
  MailIcon,
  PlusIcon,
} from "@/components/icons";
import { LikeButton } from "@/components/like-button";
import { PageSection } from "@/components/page-section";
import { RelatedIdeasSection } from "@/components/related-ideas";
import { SaveButton } from "@/components/save-button";
import { ShareButton } from "@/components/share-button";
import { SimilarSolutionsSection } from "@/components/similar-solutions";
import { BUTTON_PRIMARY, BUTTON_QUIET, NUMBER } from "@/components/ui";
import { aiConfigured } from "@/lib/ai";
import { getViewer } from "@/lib/auth";
import { parseContact, toLines, type TeamContact } from "@/lib/idea-rules";
import { getIdeaByAlias } from "@/lib/ideas";
import { appPath, ideaPath } from "@/lib/paths";

type Params = PageProps<"/app/[alias]/details">["params"];

export default function IdeaPage(props: PageProps<"/app/[alias]/details">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-accent-strong"
      >
        <ArrowLeftIcon />
        All ideas
      </Link>
      <Suspense fallback={<IdeaSkeleton />}>
        <IdeaDetails params={props.params} />
      </Suspense>
    </div>
  );
}

/*
 * The page answers a reader's questions in the order they ask them: is this about
 * my problem, what do I get, is it easy, can I trust it, who else does this, and why
 * this one. Then it asks for their reaction. A section the admin left empty is left
 * off the page.
 */
async function IdeaDetails({ params }: { params: Params }) {
  const { alias } = await params;
  const viewer = await getViewer();
  const idea = await getIdeaByAlias(alias, viewer?.id ?? null);
  if (!idea) notFound();

  const path = ideaPath(idea.alias);
  const signedIn = viewer !== null;

  const pains = toLines(idea.problem);
  const outcomes = toLines(idea.outcomes);
  const steps = toLines(idea.howItWorks);
  const hasExample = Boolean(idea.exampleInput || idea.exampleOutput);
  const worksWith = idea.worksWith
    .split(",")
    .map((tool) => tool.trim())
    .filter(Boolean);
  const hasGoodToKnow = worksWith.length > 0 || Boolean(idea.humanRole || idea.dataNote);
  // An idea whose similar solutions have never been looked for has them searched for
  // as the page is read, so the section is there before there is anything to list.
  const hasSimilar =
    idea.similar.solutions.length > 0 || (!idea.similar.searched && aiConfigured());
  const improvements = toLines(idea.improvements);
  const gains = toLines(idea.userGain);
  const hasEdge = improvements.length + gains.length > 0 || Boolean(idea.sellingPoint);
  const hasSections =
    pains.length + outcomes.length + steps.length > 0 ||
    hasExample ||
    hasGoodToKnow ||
    hasSimilar ||
    hasEdge;
  const contact = parseContact(idea.contact);

  return (
    <article className="mt-5">
      <title>{`${idea.name} · Idea Factory`}</title>

      <Cover
        alias={idea.alias}
        name={idea.name}
        coverUrl={idea.coverUrl}
        tags={idea.tags}
        eager
        className="rounded-2xl border border-line shadow-lg shadow-ink/5"
      />

      <header className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">{idea.name}</h1>
            {idea.audience && (
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-strong ring-1 ring-line">
                {idea.audience}
              </span>
            )}
          </div>
          {idea.builtBy && (
            <p className="mt-1 text-sm text-subtle">Built by {idea.builtBy}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <LikeButton
            ideaId={idea.id}
            liked={idea.liked}
            count={idea.likeCount}
            signedIn={signedIn}
            nextPath={path}
          />
          <SaveButton ideaId={idea.id} saved={idea.saved} signedIn={signedIn} nextPath={path} />
          <ShareButton path={path} />
        </div>
      </header>

      <p className="mt-5 text-lg font-semibold leading-snug">{idea.pitch}</p>
      {idea.summary && <p className="mt-2 text-muted">{idea.summary}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Link href={appPath(idea.alias)} className={BUTTON_PRIMARY}>
          Launch
          <ArrowUpRightIcon />
        </Link>
        {contact && <TalkToTeam contact={contact} ideaName={idea.name} quiet />}
      </div>

      {hasSections && (
        <div className="mt-8 space-y-4">
          {pains.length > 0 && (
            <PageSection title="Sound familiar?">
              {pains.length === 1 ? (
                // Written as a paragraph, before this section became a list.
                <p className="mt-2 whitespace-pre-line text-ink/80">{idea.problem}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {pains.map((pain, index) => (
                    <li key={index} className="rounded-xl bg-wash px-4 py-2.5 text-ink/80">
                      {pain}
                    </li>
                  ))}
                </ul>
              )}
            </PageSection>
          )}

          {outcomes.length > 0 && (
            <PageSection title="What you get">
              <ul
                className={`mt-3 grid gap-3 ${
                  outcomes.length === 3 ? "sm:grid-cols-3" : outcomes.length > 1 ? "sm:grid-cols-2" : ""
                }`}
              >
                {outcomes.map((outcome, index) => (
                  <li key={index} className="rounded-xl border border-line p-4">
                    <span className="grid size-7 place-items-center rounded-full bg-success-soft text-success">
                      <CheckIcon width={15} height={15} />
                    </span>
                    <p className="mt-2.5 text-sm font-medium leading-snug">{outcome}</p>
                  </li>
                ))}
              </ul>
            </PageSection>
          )}

          {steps.length > 0 && (
            <PageSection title="How it works">
              {steps.length === 1 ? (
                <p className="mt-2 whitespace-pre-line text-ink/80">{idea.howItWorks}</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {steps.map((step, index) => (
                    <li key={index} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className={`grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-strong ring-1 ring-line ${NUMBER}`}
                      >
                        {index + 1}
                      </span>
                      <span className="text-ink/80">{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </PageSection>
          )}

          {hasExample && (
            <PageSection title="See it in action">
              <div
                className={`mt-3 grid gap-3 ${
                  idea.exampleInput && idea.exampleOutput
                    ? "sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.25fr)]"
                    : ""
                }`}
              >
                {idea.exampleInput && (
                  <figure className="rounded-xl bg-wash p-4">
                    <figcaption className="text-xs font-medium text-subtle">You give it</figcaption>
                    <p className="mt-1.5 whitespace-pre-line text-sm text-ink/80">
                      {idea.exampleInput}
                    </p>
                  </figure>
                )}
                {idea.exampleInput && idea.exampleOutput && (
                  <span aria-hidden="true" className="grid place-items-center text-faint">
                    <ArrowRightIcon width={18} height={18} className="rotate-90 sm:rotate-0" />
                  </span>
                )}
                {idea.exampleOutput && (
                  <figure className="rounded-xl bg-accent-soft p-4 ring-1 ring-line">
                    <figcaption className="text-xs font-medium text-accent-strong">
                      You get back
                    </figcaption>
                    <p className="mt-1.5 whitespace-pre-line text-sm text-ink/90">
                      {idea.exampleOutput}
                    </p>
                  </figure>
                )}
              </div>
            </PageSection>
          )}

          {hasGoodToKnow && (
            <PageSection title="Good to know">
              <dl className="mt-1 divide-y divide-line text-sm">
                {worksWith.length > 0 && (
                  <Fact label="Works with">
                    <ul className="flex flex-wrap gap-1.5">
                      {worksWith.map((tool, index) => (
                        <li
                          key={index}
                          className="rounded-md bg-accent-soft px-2 py-1 text-xs leading-none font-medium text-accent-strong ring-1 ring-line"
                        >
                          {tool}
                        </li>
                      ))}
                    </ul>
                  </Fact>
                )}
                {idea.humanRole && <Fact label="You decide">{idea.humanRole}</Fact>}
                {idea.dataNote && <Fact label="Your data">{idea.dataNote}</Fact>}
              </dl>
            </PageSection>
          )}

          {hasSimilar && <SimilarSolutionsSection ideaId={idea.id} similar={idea.similar} />}

          {hasEdge && (
            <PageSection title="Where we go further">
              {improvements.length + gains.length > 0 && (
                <div
                  className={`mt-3 grid gap-x-6 gap-y-5 ${
                    improvements.length > 0 && gains.length > 0 ? "sm:grid-cols-2" : ""
                  }`}
                >
                  {improvements.length > 0 && (
                    <EdgeList title="What we improve" items={improvements}>
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong ring-1 ring-line">
                        <PlusIcon width={12} height={12} />
                      </span>
                    </EdgeList>
                  )}
                  {gains.length > 0 && (
                    <EdgeList title="How it improves the experience" items={gains}>
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                        <CheckIcon width={12} height={12} />
                      </span>
                    </EdgeList>
                  )}
                </div>
              )}
              {idea.sellingPoint && (
                <div className="mt-4 rounded-xl bg-accent-soft p-4 ring-1 ring-line">
                  <h3 className="text-xs font-medium text-accent-strong">Our main selling point</h3>
                  <p className="mt-1.5 whitespace-pre-line font-semibold leading-snug">
                    {idea.sellingPoint}
                  </p>
                </div>
              )}
            </PageSection>
          )}
        </div>
      )}

      {contact && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-2xl border border-line-strong bg-accent-soft p-5 sm:p-6">
          <div className="min-w-0">
            <h2 className="font-semibold">Could this help your team?</h2>
            <p className="mt-0.5 text-sm text-muted">
              Ask {idea.builtBy || "the team behind it"} a question, or tell them how you would
              use it.
            </p>
          </div>
          <TalkToTeam contact={contact} ideaName={idea.name} />
        </section>
      )}

      <section id="comments" className="mt-10 scroll-mt-20">
        <h2 className="text-lg font-semibold">
          Feedback{" "}
          <span className="text-sm font-normal text-subtle">
            (<span className={NUMBER}>{idea.commentCount}</span>)
          </span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          Would this help you? Say what you would use it for, or what is missing.
        </p>
        <div className="mt-3">
          <CommentForm ideaId={idea.id} signedIn={signedIn} nextPath={`${path}#comments`} roomy />
        </div>
        {idea.comments.length > 0 ? (
          <ul className="mt-5 space-y-2">
            {idea.comments.map((comment) => (
              <CommentItem key={comment.id} comment={comment} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-subtle">No feedback yet. Be the first to comment.</p>
        )}
      </section>

      <RelatedIdeasSection ideaId={idea.id} related={idea.related} />
    </article>
  );
}

/** One of the two lists in "Where we go further". `children` is the mark in front of every item. */
function EdgeList({
  title,
  items,
  children,
}: {
  title: string;
  items: string[];
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="text-xs font-medium text-subtle">{title}</h3>
      <ul className="mt-2 space-y-2">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2.5 text-sm text-ink/80">
            <span aria-hidden="true" className="mt-px">
              {children}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One line of "Good to know": what it is about, then what there is to know. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 py-3 last:pb-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <dt className="font-medium text-subtle">{label}</dt>
      <dd className="text-ink/80">{children}</dd>
    </div>
  );
}

/**
 * The button that reaches the people behind the idea: an email to them, or their chat
 * channel. `quiet` is for when it sits next to Launch, which stays the main action.
 */
function TalkToTeam({
  contact,
  ideaName,
  quiet,
}: {
  contact: TeamContact;
  ideaName: string;
  quiet?: boolean;
}) {
  const look = quiet ? BUTTON_QUIET : BUTTON_PRIMARY;
  if (contact.kind === "email") {
    const subject = encodeURIComponent(`Idea Factory: ${ideaName}`);
    return (
      <a href={`mailto:${contact.address}?subject=${subject}`} className={look}>
        <MailIcon />
        Talk to the team
      </a>
    );
  }
  return (
    <a href={contact.url} target="_blank" rel="noopener noreferrer" className={look}>
      <CommentIcon />
      Talk to the team
    </a>
  );
}

function IdeaSkeleton() {
  return (
    <div aria-hidden="true" className="mt-5 animate-pulse">
      <div className="aspect-[2/1] rounded-2xl bg-line" />
      <div className="mt-6 h-8 w-1/2 rounded bg-line" />
      <div className="mt-5 h-5 w-full rounded bg-accent-soft" />
      <div className="mt-2 h-5 w-2/3 rounded bg-accent-soft" />
    </div>
  );
}
