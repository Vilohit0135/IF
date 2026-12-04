"use client";

import { useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import { deleteIdeaAction } from "@/lib/actions/admin";
import { TrashIcon } from "./icons";
import { BUTTON_DANGER, BUTTON_QUIET, ICON_BUTTON } from "./ui";

/** Deletes an idea after the admin confirms in a dialog; cancelling leaves it untouched. */
export function DeleteIdeaButton({ id, name }: { id: number; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${name}`}
        title="Delete"
        onClick={() => dialog.current?.showModal()}
        className={`${ICON_BUTTON} hover:bg-danger-soft hover:text-danger`}
      >
        <TrashIcon />
      </button>

      {/* A native dialog: it keeps focus inside, closes on Escape, and dims the page behind it. */}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        // The dialog's own box is filled by the form, so a click that lands on it is on the dimmed page.
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl shadow-ink/30 backdrop:bg-ink/45 backdrop:backdrop-blur-[2px] open:animate-rise motion-reduce:open:animate-none"
      >
        <form action={deleteIdeaAction} className="p-6">
          <input type="hidden" name="id" value={id} />
          <span className="grid size-11 place-items-center rounded-xl bg-danger-soft text-danger">
            <TrashIcon width={20} height={20} />
          </span>
          <h2 id={titleId} className="mt-4 text-lg font-semibold tracking-tight">
            Delete this idea?
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            <span className="font-medium text-ink [overflow-wrap:anywhere]">{name}</span> will leave
            the gallery, along with its likes, comments and cover image. This can&apos;t be undone.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <CancelButton onClick={() => dialog.current?.close()} />
            <ConfirmButton />
          </div>
        </form>
      </dialog>
    </>
  );
}

function CancelButton({ onClick }: { onClick: () => void }) {
  const { pending } = useFormStatus();
  return (
    // First in the dialog, so it has focus when the dialog opens: Enter cancels, not deletes.
    <button type="button" autoFocus disabled={pending} onClick={onClick} className={BUTTON_QUIET}>
      Cancel
    </button>
  );
}

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={BUTTON_DANGER}>
      {pending ? "Deleting…" : "Delete idea"}
    </button>
  );
}
