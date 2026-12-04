"use client";

import { useActionState, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { updateNameAction } from "@/lib/actions/profile";
import { MAX_NAME_LENGTH } from "@/lib/profile-rules";
import { CheckIcon, LockIcon } from "./icons";
import { BUTTON_PRIMARY, FIELD, NUMBER } from "./ui";

type ProfileFormProps = {
  /** The name as it is saved now. */
  name: string;
  email: string;
};

/** The viewer's own details: a name they can change and the email they sign in with. */
export function ProfileForm(props: ProfileFormProps) {
  // Next.js keeps recently visited pages alive in the background. Keying on bfcacheId
  // starts each fresh visit from the saved name, without a half-typed one or an old "Saved".
  const { bfcacheId } = useRouter();
  return <ProfileFields key={bfcacheId} {...props} />;
}

function ProfileFields({ name, email }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateNameAction, {
    name,
    error: null,
    saved: false,
  });
  const [value, setValue] = useState(name);
  // After a save, show the name as it was stored, with stray spaces gone.
  const [answered, setAnswered] = useState(state);
  if (answered !== state) {
    setAnswered(state);
    if (state.saved) setValue(state.name);
  }
  const id = useId();

  const changed = value.replace(/\s+/g, " ").trim() !== name;

  return (
    <form action={formAction} className="@container">
      <div className="grid gap-5 p-5 @lg:grid-cols-2 sm:p-6">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={id} className="block text-sm font-medium">
              Name
            </label>
            {/* For the eye only: the field's own limit already stops typing at the maximum. */}
            <span
              aria-hidden="true"
              className={`text-xs ${NUMBER} ${value.length >= MAX_NAME_LENGTH ? "text-danger" : "text-faint"}`}
            >
              {value.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id={id}
            name="name"
            required
            maxLength={MAX_NAME_LENGTH}
            autoComplete="name"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={`${id}-note`}
            className={`${FIELD} mt-1.5 aria-invalid:border-danger/60`}
          />
          <p
            id={`${id}-note`}
            role={state.error ? "alert" : undefined}
            className={`mt-1.5 text-xs ${state.error ? "text-danger" : "text-subtle"}`}
          >
            {state.error ?? "Shown in the header and next to your comments."}
          </p>
        </div>

        <div>
          <label htmlFor={`${id}-email`} className="block text-sm font-medium">
            Email
          </label>
          <div className="relative mt-1.5">
            <LockIcon
              width={14}
              height={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint"
            />
            <input
              id={`${id}-email`}
              type="email"
              value={email}
              readOnly
              aria-describedby={`${id}-email-note`}
              className={`${FIELD} cursor-default bg-wash pl-9 text-muted`}
            />
          </div>
          <p id={`${id}-email-note`} className="mt-1.5 text-xs text-subtle">
            You sign in with this address, so it can&apos;t be changed here.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-line px-5 py-3.5 sm:px-6">
        {state.saved && !changed && !pending && (
          <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
            <CheckIcon />
            Saved
          </p>
        )}
        <button type="submit" disabled={pending || !changed} className={BUTTON_PRIMARY}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
