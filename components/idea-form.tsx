"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveIdeaAction, type IdeaFormState } from "@/lib/actions/admin";
import {
  LIMITS,
  MIN_SCORED_LENGTH,
  SCORED_FIELDS,
  averageScore,
  canonText,
  type ScoredField,
} from "@/lib/idea-rules";
import type { EdgeDraft, IdeaBrief, IdeaCardData, IdeaDraft, IdeaEditData } from "@/lib/types";
import { CoverEditor, type CoverCrop } from "./cover-editor";
import { Field } from "./form-field";
import { IdeaCard } from "./idea-card";
import { IdeaTile } from "./idea-tile";
import { CloseIcon, DeckIcon, GridIcon, SparkIcon, UploadIcon } from "./icons";
import { ScoreBadge } from "./score-badge";
import { ScorePanel, type ScoreRow } from "./score-panel";
import { Segmented } from "./segmented";
import { SimilarField, askMarket, similarValue, type SimilarRow } from "./similar-field";
import { BUTTON_INLINE, BUTTON_PRIMARY, BUTTON_QUIET, FIELD, ICON_BUTTON } from "./ui";
import { WritingField, type ScoreEntry } from "./writing-field";

const INITIAL: IdeaFormState = { error: null, fieldErrors: {}, values: null };
const CONTROL = `${FIELD} mt-1.5 aria-invalid:border-danger/60`;

// The server checks the same limits when it saves (lib/actions/admin.ts); the form
// uses them to count characters and to turn down a file before it is uploaded.
const COVER_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_COVER_BYTES = 4 * 1024 * 1024;

/** A cover is shown about a thousand pixels wide at most; anything wider only adds weight. */
const COVER_MAX_WIDTH = 1600;
/** An image this light, and no wider than that, is kept exactly as it was chosen. */
const COVER_LIGHT_BYTES = 400 * 1024;

/**
 * Makes a chosen image light enough to be a cover: no wider than 1600 pixels, saved
 * as a JPEG. A heavy cover is slow for everyone who opens the gallery and slow to
 * read back from the database. The file comes back unchanged when it is already
 * light, when it is a GIF (redrawing one would stop its animation), or when the
 * browser cannot redraw it.
 */
async function fitCover(file: File): Promise<File> {
  if (file.type === "image/gif") return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, COVER_MAX_WIDTH / image.width);
    if (scale === 1 && file.size <= COVER_LIGHT_BYTES) {
      image.close();
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    // A JPEG has no see-through parts, so they are filled with white, not left black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();

    const lighter = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!lighter || lighter.size >= file.size) return file;
    return new File([lighter], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/** What each scored field is called, above the field and in the overall score's graph. */
const WRITING_LABELS: Record<ScoredField, string> = {
  pitch: "One-line pitch",
  summary: "Short summary",
  problem: "Sound familiar?",
  outcomes: "What you get",
  howItWorks: "How it works",
  exampleInput: "You give it",
  exampleOutput: "You get back",
  humanRole: "You decide",
  dataNote: "Your data",
  improvements: "What we improve",
  userGain: "How it improves the experience",
  sellingPoint: "Our main selling point",
};

/** The three parts of "Where we go further", which the AI can draft together. */
const EDGE_FIELDS = ["improvements", "userGain", "sellingPoint"] as const;

const LOOKS = [
  { id: "card", label: "Deck card", icon: <DeckIcon width={14} height={14} /> },
  { id: "tile", label: "Grid tile", icon: <GridIcon width={14} height={14} /> },
] as const;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.alias)
    .replace(/-+$/, "");
}

function fileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A titled group of fields, with a line saying where they end up. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface shadow-sm shadow-ink/5">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="font-semibold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">{children}</div>
    </section>
  );
}

type IdeaFormProps = {
  /** The idea to edit. Leave out to create one. */
  idea?: IdeaEditData;
  /**
   * A new idea that began as a scored idea: the page text drafted for it, to start
   * the form from. The admin checks it and fills in the rest.
   */
  draft?: { candidateId: number; title: string; values: IdeaDraft };
  /** Whether the AI is set up. Without it the text fields have no scores and no rewrite. */
  assist: boolean;
};

/** Create or edit an idea. */
export function IdeaForm({ idea, draft, assist }: IdeaFormProps) {
  // Next.js keeps recently visited pages alive in the background. Keying on
  // bfcacheId starts each fresh visit with a clean form, so "New idea" never
  // reopens holding the previous idea's text.
  const { bfcacheId } = useRouter();
  const key = `${idea?.id ?? (draft ? `draft-${draft.candidateId}` : "new")}:${bfcacheId}`;
  return <IdeaFields key={key} idea={idea} draft={draft} assist={assist} />;
}

function IdeaFields({ idea, draft, assist }: IdeaFormProps) {
  const [state, formAction, pending] = useActionState(saveIdeaAction, INITIAL);
  // What the form starts from: the saved idea, the draft of a scored idea, or nothing.
  const start = idea ?? draft?.values;
  // Every text field is held here, which is what lets the preview, the character
  // counts and the scores follow along, and keeps the text after a save is turned down.
  const [values, setValues] = useState({
    name: start?.name ?? "",
    alias: idea?.alias ?? slugify(draft?.values.name ?? ""),
    contact: idea?.contact ?? "",
    appUrl: idea?.appUrl ?? "",
    pitch: start?.pitch ?? "",
    summary: start?.summary ?? "",
    audience: start?.audience ?? "",
    builtBy: idea?.builtBy ?? "",
    tags: idea?.tags.join(", ") ?? "",
    problem: start?.problem ?? "",
    outcomes: start?.outcomes ?? "",
    howItWorks: start?.howItWorks ?? "",
    exampleInput: start?.exampleInput ?? "",
    exampleOutput: start?.exampleOutput ?? "",
    worksWith: idea?.worksWith ?? "",
    humanRole: idea?.humanRole ?? "",
    dataNote: idea?.dataNote ?? "",
    improvements: idea?.improvements ?? "",
    userGain: idea?.userGain ?? "",
    sellingPoint: idea?.sellingPoint ?? "",
  });
  // The similar solutions listed on the idea's page, and whether that list is settled
  // (the web was searched, or it was changed by hand). An unsettled list is searched
  // for by the page itself.
  const [similar, setSimilar] = useState<SimilarRow[]>(
    () => idea?.similar.solutions.map((solution, index) => ({ ...solution, key: `saved-${index}` })) ?? [],
  );
  const [similarSearched, setSimilarSearched] = useState(idea?.similar.searched ?? false);
  // The AI's draft of "Where we go further": whether one is on its way, what went
  // wrong, and what the last one replaced.
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftUndo, setDraftUndo] = useState<{ before: EdgeDraft; after: EdgeDraft } | null>(null);
  const draftRequest = useRef<AbortController | null>(null);
  // The score in hand for each scored field, with the text it was given for. An idea
  // being edited starts with the scores it was saved with.
  const [scored, setScored] = useState(() => {
    const entries: Partial<Record<ScoredField, ScoreEntry>> = {};
    for (const field of SCORED_FIELDS) {
      const score = idea?.scores[field];
      if (idea && score) entries[field] = { text: canonText(idea[field]), score, token: null };
    }
    return entries;
  });
  // While creating, the alias follows the name until someone edits it by hand.
  const [aliasTouched, setAliasTouched] = useState(Boolean(idea));
  // The image chosen in this visit, shown before it is saved.
  // `from` is the weight it had before it was made lighter, when it was.
  // `source` is the image before any crop, so cropping again starts from it and not
  // from the last crop; `crop` is where that last crop left off.
  const [picked, setPicked] = useState<{
    url: string;
    name: string;
    size: number;
    from: number | null;
    source: Blob | string;
    crop: CoverCrop | null;
  } | null>(null);
  const [cropping, setCropping] = useState(false);
  const [coverNote, setCoverNote] = useState<string | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [look, setLook] = useState<(typeof LOOKS)[number]["id"]>("card");
  const form = useRef<HTMLFormElement>(null);
  const fileField = useRef<HTMLInputElement>(null);

  // When a save is turned down the browser's file field comes back empty, so the
  // chosen image is gone even though nothing was wrong with it. Say so.
  const [answered, setAnswered] = useState(state);
  if (answered !== state) {
    setAnswered(state);
    setCoverNote(
      state.fieldErrors.cover ??
        (picked ? "Choose the image again. It isn't kept when a save doesn't go through." : null),
    );
    setPicked(null);
  }

  // Release each preview picture when it is replaced or the form goes away.
  useEffect(() => {
    if (!picked) return;
    return () => URL.revokeObjectURL(picked.url);
  }, [picked]);

  // After a save is turned down, go to the first field that needs fixing.
  useEffect(() => {
    if (!state.error) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  const errors = state.fieldErrors;
  const tags = values.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  function set(key: keyof typeof values) {
    return (value: string) => setValues((current) => ({ ...current, [key]: value }));
  }

  function change(key: keyof typeof values) {
    const setValue = set(key);
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValue(event.target.value);
  }

  /** What every scored field is given: its text, its score and where to put new ones. */
  function writing(field: ScoredField) {
    return {
      field,
      label: WRITING_LABELS[field],
      value: values[field],
      onValue: set(field),
      entry: scored[field] ?? null,
      onEntry: (entry: ScoreEntry) => setScored((current) => ({ ...current, [field]: entry })),
      error: errors[field],
      idea: { name: values.name, pitch: values.pitch },
      assist,
      paused: pending,
    };
  }

  // The scores that are for the text as it stands. Their seals go along with the save,
  // so the server stores these numbers and not ones it would have to work out again.
  const upToDate = SCORED_FIELDS.flatMap((field) => {
    const entry = scored[field];
    return entry && entry.text === canonText(values[field]) ? [{ field, entry }] : [];
  });
  const overall = averageScore(upToDate.map(({ entry }) => entry.score));
  const tokens = Object.fromEntries(
    upToDate.flatMap(({ field, entry }) => (entry.token ? [[field, entry.token]] : [])),
  );

  // Every scored field as the overall score's panel shows it, with or without marks.
  const scoreRows: ScoreRow[] = SCORED_FIELDS.map((field) => {
    const length = canonText(values[field]).length;
    return {
      field,
      label: WRITING_LABELS[field],
      score: upToDate.find((row) => row.field === field)?.entry.score ?? null,
      note:
        length === 0
          ? "Not written yet"
          : length < MIN_SCORED_LENGTH
            ? "Too short to score"
            : "Not scored yet",
    };
  });

  // A draft still on its way when the form is left is called off.
  useEffect(() => () => draftRequest.current?.abort(), []);

  /** What the idea's page says it does so far, for the web search and the draft to go on. */
  function brief(): IdeaBrief {
    return {
      name: values.name,
      pitch: values.pitch,
      summary: values.summary,
      audience: values.audience,
      problem: values.problem,
      outcomes: values.outcomes,
      howItWorks: values.howItWorks,
    };
  }

  /** Has the AI write "Where we go further" from the idea's text and the similar solutions. */
  async function draftEdge() {
    const controller = new AbortController();
    draftRequest.current = controller;
    setDrafting(true);
    setDraftError(null);
    try {
      const after = await askMarket(
        {
          action: "draft",
          idea: brief(),
          similar: similar.map(({ name, offers, url }) => ({ name, offers, url })),
        },
        controller.signal,
      );
      if (!EDGE_FIELDS.some((field) => after[field])) {
        throw new Error("There wasn't enough to go on. Fill in more of the page above, then try again.");
      }
      setDraftUndo({
        before: {
          improvements: values.improvements,
          userGain: values.userGain,
          sellingPoint: values.sellingPoint,
        },
        after,
      });
      setValues((current) => ({ ...current, ...after }));
    } catch (failure) {
      if (!controller.signal.aborted) {
        setDraftError(failure instanceof Error ? failure.message : "The draft didn't work. Try again.");
      }
    } finally {
      setDrafting(false);
    }
  }

  // "Undo" is offered for as long as the draft is still what the three fields hold.
  const canUndoDraft =
    draftUndo !== null && !drafting && EDGE_FIELDS.every((field) => values[field] === draftUndo.after[field]);

  /** Brings a field into view and puts the cursor in it. */
  function goToField(field: ScoredField) {
    const control = form.current?.querySelector<HTMLElement>(`[name="${field}"]`);
    control?.scrollIntoView({ block: "center" });
    control?.focus({ preventScroll: true });
  }

  async function chooseCover(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    const problem = !file
      ? null
      : !COVER_TYPES.includes(file.type)
        ? "Choose a PNG, JPEG, WebP or GIF image."
        : file.size > MAX_COVER_BYTES
          ? "Choose an image smaller than 4 MB."
          : null;
    if (!file || problem) {
      input.value = ""; // nothing unusable is left waiting to be uploaded
      setPicked(null);
      setCoverNote(problem);
      return;
    }
    setCoverNote(null);

    const fitted = await fitCover(file);
    // Another image was chosen, or this one taken away, while it was being redrawn.
    if (input.files?.[0] !== file) return;
    if (fitted !== file) {
      // The field has to hold the lighter file, because the field is what gets uploaded.
      const transfer = new DataTransfer();
      transfer.items.add(fitted);
      input.files = transfer.files;
    }
    setPicked({
      url: URL.createObjectURL(fitted),
      name: file.name,
      size: fitted.size,
      from: fitted === file ? null : file.size,
      source: fitted,
      crop: null,
    });
  }

  function clearCover() {
    if (fileField.current) fileField.current.value = "";
    setPicked(null);
    setCoverNote(null);
  }

  // What the crop dialog works on: the image chosen now, or else the saved cover.
  const cropSource = picked?.source ?? (removeCover ? null : (idea?.coverUrl ?? null));

  /** Opens the crop dialog, or, when there is no image yet, the file picker. */
  function adjustCover() {
    if (cropSource) setCropping(true);
    else fileField.current?.click();
  }

  /** Puts the cropped cover in the file field, which is what gets uploaded. */
  function applyCrop(file: File, crop: CoverCrop) {
    if (!fileField.current || !cropSource) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileField.current.files = transfer.files;
    setPicked({
      url: URL.createObjectURL(file),
      name: picked?.name ?? "Current image",
      size: file.size,
      from: null,
      source: cropSource,
      crop,
    });
    setRemoveCover(false);
    setCoverNote(null);
    setCropping(false);
  }

  // The idea as the gallery would show it right now, with stand-ins for what is still empty.
  const preview: IdeaCardData = {
    id: idea?.id ?? 0,
    alias: values.alias || "new-idea",
    name: values.name.trim() || "Idea name",
    pitch: values.pitch.trim() || "Your one-line pitch shows here.",
    summary: values.summary.trim(),
    audience: values.audience.trim(),
    builtBy: values.builtBy.trim(),
    tags: tags.slice(0, LIMITS.tags),
    coverUrl: picked?.url ?? (removeCover ? null : (idea?.coverUrl ?? null)),
    likeCount: 0,
    commentCount: 0,
    isNew: !idea,
    liked: false,
    saved: false,
    recentComments: [],
  };

  return (
    <form
      ref={form}
      action={formAction}
      className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-6"
    >
      {idea && <input type="hidden" name="id" value={idea.id} />}
      <input type="hidden" name="scoreTokens" value={JSON.stringify(tokens)} />
      <input type="hidden" name="similar" value={similarValue(similar)} />
      <input type="hidden" name="similarSearched" value={similarSearched ? "yes" : "no"} />
      {draft && <input type="hidden" name="candidateId" value={draft.candidateId} />}

      <div className="space-y-5 lg:col-start-1 lg:row-start-1">
        {draft && (
          <div className="rounded-2xl border border-line-strong bg-accent-soft px-5 py-4 text-sm sm:px-6">
            <p className="font-semibold">Drafted from your scored idea &ldquo;{draft.title}&rdquo;</p>
            <p className="mt-1 text-muted">
              The AI wrote this from what you told it, and left a field empty where you gave it
              nothing to go on. Check every field before you save. The team contact and the three
              Good to know fields are yours to fill in: they are facts only you have.
            </p>
          </div>
        )}

        {assist && <ScorePanel rows={scoreRows} onJump={goToField} />}

        <Section
          title="Basics"
          description="What the idea is called, where it lives and who to ask about it."
        >
          <Field
            label="Name"
            required
            error={errors.name}
            used={values.name.length}
            max={LIMITS.name}
          >
            {(a11y) => (
              <input
                {...a11y}
                name="name"
                required
                maxLength={LIMITS.name}
                value={values.name}
                onChange={(event) => {
                  const name = event.target.value;
                  setValues((current) => ({
                    ...current,
                    name,
                    alias: aliasTouched ? current.alias : slugify(name),
                  }));
                }}
                placeholder="Meeting Notes Summarizer"
                className={CONTROL}
              />
            )}
          </Field>

          <Field
            label="Alias"
            required
            error={errors.alias}
            hint={
              aliasTouched
                ? "The idea's web address. Lowercase letters, numbers and hyphens."
                : "The idea's web address. It follows the name until you change it."
            }
          >
            {(a11y) => (
              <div className="mt-1.5 flex">
                <span className="inline-flex shrink-0 items-center rounded-l-lg border border-r-0 border-line bg-wash px-3 font-mono text-sm text-subtle">
                  /app/
                </span>
                <input
                  {...a11y}
                  name="alias"
                  required
                  maxLength={LIMITS.alias}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  title="Lowercase letters, numbers and single hyphens"
                  value={values.alias}
                  onChange={(event) => {
                    const alias = event.target.value.toLowerCase();
                    setValues((current) => ({ ...current, alias }));
                    setAliasTouched(true);
                  }}
                  placeholder="meeting-notes-summarizer"
                  className={`${FIELD} min-w-0 flex-1 rounded-l-none font-mono aria-invalid:border-danger/60`}
                />
              </div>
            )}
          </Field>

          <Field
            label="Team contact"
            required
            error={errors.contact}
            hint="An email address, or a link to the team's chat channel. The Talk to the team button on the idea's page opens it."
            className="sm:col-span-2"
          >
            {(a11y) => (
              <input
                {...a11y}
                name="contact"
                required
                maxLength={LIMITS.contact}
                value={values.contact}
                onChange={change("contact")}
                placeholder="team@yourcompany.com"
                autoComplete="off"
                className={CONTROL}
              />
            )}
          </Field>

          <Field
            label="App link"
            error={errors.appUrl}
            hint={`Where the idea's app is hosted. Launch opens /app/${values.alias || "{alias}"}, which forwards here. Leave it empty until the app is live.`}
            className="sm:col-span-2"
          >
            {(a11y) => (
              <input
                {...a11y}
                name="appUrl"
                type="url"
                inputMode="url"
                maxLength={LIMITS.appUrl}
                value={values.appUrl}
                onChange={change("appUrl")}
                placeholder="https://sop-analyzer.vercel.app"
                autoComplete="off"
                className={CONTROL}
              />
            )}
          </Field>
        </Section>

        <Section
          title="Gallery card"
          description="What people read while browsing. The preview shows it as you type."
        >
          <WritingField
            {...writing("pitch")}
            required
            hint="The headline on the card."
            placeholder="Turn a 60-minute call into decisions, owners and next steps."
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("summary")}
            rows={3}
            hint="One or two sentences shown under the pitch."
            className="sm:col-span-2"
          />

          <Field
            label="Who it's for"
            error={errors.audience}
            hint='For example "All Teams" or "Sales and Support".'
          >
            {(a11y) => (
              <input
                {...a11y}
                name="audience"
                maxLength={LIMITS.audience}
                value={values.audience}
                onChange={change("audience")}
                className={CONTROL}
              />
            )}
          </Field>

          <Field label="Built by" error={errors.builtBy} hint="The team or person behind it.">
            {(a11y) => (
              <input
                {...a11y}
                name="builtBy"
                maxLength={LIMITS.builtBy}
                value={values.builtBy}
                onChange={change("builtBy")}
                className={CONTROL}
              />
            )}
          </Field>

          <Field
            label="Tags"
            error={errors.tags}
            hint={
              tags.length > LIMITS.tags ? (
                <span className="text-danger">
                  Only {LIMITS.tags} tags fit on the cover. Remove {tags.length - LIMITS.tags}.
                </span>
              ) : (
                `Up to ${LIMITS.tags}, separated by commas. Shown on the cover image.`
              )
            }
            className="sm:col-span-2"
          >
            {(a11y) => (
              <>
                <input
                  {...a11y}
                  name="tags"
                  value={values.tags}
                  onChange={change("tags")}
                  placeholder="Google Meet, Jira, Slack"
                  className={CONTROL}
                />
                {tags.length > 0 && (
                  <ul aria-hidden="true" className="mt-2 flex flex-wrap gap-1.5">
                    {tags.map((tag, index) => (
                      <li
                        key={`${tag}-${index}`}
                        className={`rounded-md px-2 py-1 text-[11px] leading-none font-medium ${
                          index < LIMITS.tags
                            ? "bg-accent-soft text-accent-strong ring-1 ring-line"
                            : "bg-danger-soft text-danger line-through"
                        }`}
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Field>
        </Section>

        <Section
          title="Cover image"
          description="The picture at the top of the card. Without one, a cover is made from the idea's name."
        >
          <div className="sm:col-span-2">
            {picked ? (
              <div className="flex items-center gap-3 rounded-xl border border-line bg-wash/60 p-3">
                <button
                  type="button"
                  onClick={adjustCover}
                  aria-label="Zoom and crop the image"
                  title="Zoom and crop"
                  className="shrink-0 overflow-hidden rounded-lg border border-line transition hover:ring-2 hover:ring-accent/40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={picked.url} alt="" className="block h-14 w-28 object-cover" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{picked.name}</p>
                  <p className="text-xs text-subtle">
                    {fileSize(picked.size)}
                    {picked.from !== null && `, made lighter from ${fileSize(picked.from)}`}
                    {picked.crop && ", cropped"} · saved with the idea
                  </p>
                </div>
                <button type="button" onClick={adjustCover} className={BUTTON_INLINE}>
                  Zoom and crop
                </button>
                <button
                  type="button"
                  onClick={clearCover}
                  aria-label="Remove the chosen image"
                  title="Remove"
                  className={ICON_BUTTON}
                >
                  <CloseIcon />
                </button>
              </div>
            ) : (
              idea?.coverUrl && (
                <div className="mb-3 flex items-center gap-3 rounded-xl border border-line bg-wash/60 p-3">
                  <button
                    type="button"
                    onClick={adjustCover}
                    disabled={removeCover}
                    aria-label="Zoom and crop the image"
                    title="Zoom and crop"
                    className="shrink-0 overflow-hidden rounded-lg border border-line transition enabled:hover:ring-2 enabled:hover:ring-accent/40"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={idea.coverUrl}
                      alt=""
                      className={`block h-14 w-28 object-cover transition ${
                        removeCover ? "opacity-40 grayscale" : ""
                      }`}
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">Current image</p>
                    <label className="mt-1 flex items-center gap-2 text-sm text-muted">
                      <input
                        type="checkbox"
                        name="removeCover"
                        checked={removeCover}
                        onChange={(event) => setRemoveCover(event.target.checked)}
                        className="size-4 accent-accent"
                      />
                      Remove it and use a generated cover
                    </label>
                  </div>
                  {!removeCover && (
                    <button type="button" onClick={adjustCover} className={BUTTON_INLINE}>
                      Zoom and crop
                    </button>
                  )}
                </div>
              )
            )}

            {/* The file field covers this whole area, so a click or a dropped file anywhere in it works.
                It stays in the page while an image is chosen, because it is what carries the file. */}
            <div
              onDragEnter={() => setDragging(true)}
              onDragLeave={() => setDragging(false)}
              onDrop={() => setDragging(false)}
              className={`relative rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors has-focus-visible:border-accent ${
                dragging
                  ? "border-accent bg-accent-soft"
                  : "border-line-strong bg-wash/50 hover:border-accent/50 hover:bg-accent-soft/50"
              } ${picked ? "hidden" : ""}`}
            >
              <span className="mx-auto grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-strong ring-1 ring-line">
                <UploadIcon width={18} height={18} />
              </span>
              <p className="mt-3 text-sm font-medium">
                {idea?.coverUrl ? "Choose a different image" : "Choose an image"}, or drag one here
              </p>
              <p className="mt-1 text-xs text-subtle">
                PNG, JPEG, WebP or GIF up to 4 MB. A wide 2:1 image, such as 1600×800, fits best.
                A bigger or heavier one is scaled down to that width when you choose it.
              </p>
              <input
                ref={fileField}
                type="file"
                name="cover"
                accept={COVER_TYPES.join(",")}
                onChange={chooseCover}
                aria-label="Cover image"
                aria-invalid={coverNote ? true : undefined}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </div>
            {coverNote && (
              <p role="alert" className="mt-2 text-xs text-danger">
                {coverNote}
              </p>
            )}
          </div>
        </Section>

        <Section
          title="Details page"
          description="The story the idea's page tells, in the order it tells it. A part left empty is left off the page."
        >
          <WritingField
            {...writing("problem")}
            rows={4}
            hint="2 to 4 pain points, one per line, in the words of the person who has them."
            placeholder={
              "The same bug gets reported five times through three channels\nReports arrive with no steps to reproduce"
            }
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("outcomes")}
            rows={4}
            hint="About 3 outcomes, one per line. Say what gets better, not what the features are."
            placeholder={
              "Duplicates flagged before anyone reads them twice\nTickets that arrive with steps, severity and owner filled in"
            }
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("howItWorks")}
            rows={4}
            hint="About 3 steps, one per line, in the order someone does them."
            placeholder={
              "Paste or forward a bug report\nIt checks recent reports and flags likely duplicates\nYou review the drafted ticket and file it"
            }
            className="sm:col-span-2"
          />
        </Section>

        <Section
          title="See it in action"
          description="One example, so people can picture using it. The page shows the two side by side."
        >
          <WritingField
            {...writing("exampleInput")}
            rows={3}
            hint="What a colleague would type, paste or upload."
            placeholder="App crashes when I upload a big file"
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("exampleOutput")}
            rows={4}
            hint="What comes back for that example."
            placeholder="A drafted ticket with steps to reproduce, the likely duplicate, a severity and the owning team."
            className="sm:col-span-2"
          />
        </Section>

        <Section
          title="Good to know"
          description="What helps people trust it. Leave out what doesn't apply."
        >
          <Field
            label="Works with"
            error={errors.worksWith}
            hint="The tools it connects to, separated by commas."
            used={values.worksWith.length}
            max={LIMITS.worksWith}
            className="sm:col-span-2"
          >
            {(a11y) => (
              <input
                {...a11y}
                name="worksWith"
                maxLength={LIMITS.worksWith}
                value={values.worksWith}
                onChange={change("worksWith")}
                placeholder="Jira, Slack"
                className={CONTROL}
              />
            )}
          </Field>

          <WritingField
            {...writing("humanRole")}
            rows={2}
            hint="Where a person stays in charge."
            placeholder="It drafts the ticket; an engineer reviews and files it."
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("dataNote")}
            rows={2}
            hint="What happens to what people put in."
            placeholder="Reports stay inside our workspace and are not used to train AI models."
            className="sm:col-span-2"
          />
        </Section>

        <Section
          title="Who else does this"
          description="What already exists, so people can see where this idea stands. A list left empty is left off the page."
        >
          <SimilarField
            rows={similar}
            onRows={setSimilar}
            searched={similarSearched}
            onSearched={() => setSimilarSearched(true)}
            brief={brief}
            error={errors.similar}
            assist={assist}
            paused={pending}
          />
        </Section>

        <Section
          title="Where we go further"
          description="What this idea improves on, what that changes for the person using it, and why that is the reason to choose it. A part left empty is left off the page."
        >
          {assist && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-accent-soft/60 px-4 py-3 ring-1 ring-line sm:col-span-2">
              <p className="min-w-0 flex-1 basis-64 text-xs text-muted">
                {draftError ? (
                  <span role="alert" className="text-danger">
                    {draftError}
                  </span>
                ) : drafting ? (
                  "Writing a draft from the idea's text and the similar solutions…"
                ) : (
                  "The AI can write a first draft of these three from the idea's text above and the similar solutions. It replaces what is in them, so check every line."
                )}
              </p>
              <span className="flex items-center">
                {canUndoDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setValues((current) => ({ ...current, ...draftUndo.before }));
                      setDraftUndo(null);
                    }}
                    className={BUTTON_INLINE}
                  >
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={draftEdge}
                  disabled={drafting || pending}
                  className={BUTTON_INLINE}
                >
                  <SparkIcon
                    width={13}
                    height={13}
                    className={drafting ? "animate-spin motion-reduce:animate-none" : undefined}
                  />
                  {drafting ? "Drafting…" : "Draft with AI"}
                </button>
              </span>
            </div>
          )}

          <WritingField
            {...writing("improvements")}
            rows={4}
            hint="2 to 4 points, one per line: what this idea does better than, or differently from, what exists."
            placeholder={
              "Checks a new report against every report from the last month, not only the open ones\nDrafts the whole ticket, with steps, severity and owner"
            }
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("userGain")}
            rows={4}
            hint="2 to 4 points, one per line: what gets better for the person using it."
            placeholder={
              "You stop reading the same bug five times\nA ticket is ready to file as soon as you open it"
            }
            className="sm:col-span-2"
          />

          <WritingField
            {...writing("sellingPoint")}
            rows={2}
            hint="One or two sentences: the single strongest reason to choose this."
            placeholder="It drafts the whole ticket, so engineers check a report instead of retyping it."
            className="sm:col-span-2"
          />
        </Section>
      </div>

      {/* On a wide screen the preview has the right-hand column to itself, beside both the
          fields and the save bar, so the bar can never slide over it. */}
      <aside
        aria-label="Preview"
        className="mt-5 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Live preview</h2>
          <Segmented label="Preview as" value={look} onChange={setLook} options={LOOKS} />
        </div>
        <div className={`relative mt-3 ${look === "tile" ? "mx-auto max-w-72" : ""}`}>
          {/* A picture of the real card: nothing in it can be clicked or tabbed to. */}
          <div inert>
            {look === "card" ? (
              <IdeaCard idea={preview} signedIn withoutFeedback />
            ) : (
              <IdeaTile idea={preview} signedIn />
            )}
          </div>
          {/* Laid over the card's picture: a click on it opens the crop dialog. */}
          <button
            type="button"
            onClick={adjustCover}
            aria-label={cropSource ? "Zoom and crop the cover image" : "Choose a cover image"}
            className="group absolute inset-x-0 top-0 grid aspect-[2/1] cursor-pointer place-items-center rounded-t-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            <span className="rounded-lg bg-ink/75 px-3 py-1.5 text-xs font-medium text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {cropSource ? "Zoom and crop" : "Choose an image"}
            </span>
          </button>
        </div>
        <p className="mt-3 text-xs text-subtle">
          How the idea will look in the gallery. It follows what you type. Click the picture to
          zoom and crop it.
        </p>
        {cropping && cropSource && (
          <CoverEditor
            source={cropSource}
            name={picked?.name ?? "cover"}
            crop={picked?.crop ?? null}
            onApply={applyCrop}
            onClose={() => setCropping(false)}
          />
        )}
      </aside>

      {/* Stays at the bottom of the window, so saving never needs a scroll to the end of the form. */}
      <div className="sticky bottom-3 z-20 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-line bg-surface/90 px-4 py-3 shadow-lg shadow-ink/10 backdrop-blur lg:col-start-1">
        {state.error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {state.error}
          </p>
        ) : (
          <p className="text-sm text-muted">
            {idea
              ? "Changes show in the gallery as soon as you save."
              : "The idea appears in the gallery as soon as you save it."}
          </p>
        )}
        <div className="ml-auto flex items-center gap-2">
          {/* The figure from the top of the form, kept in sight while the fields further down are written. */}
          {assist && overall !== null && (
            <p className="mr-2 text-sm text-muted">
              Overall score <ScoreBadge mark={overall} />
            </p>
          )}
          <Link href="/admin" className={BUTTON_QUIET}>
            Cancel
          </Link>
          <button type="submit" disabled={pending} className={BUTTON_PRIMARY}>
            {pending && (
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
              />
            )}
            {pending ? "Saving…" : idea ? "Save changes" : "Add idea"}
          </button>
        </div>
      </div>
    </form>
  );
}
