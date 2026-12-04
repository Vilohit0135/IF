"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./icons";
import { ICON_BUTTON } from "./ui";

/**
 * A dialog over the page, for content too long for a small confirmation: a title, a
 * body that scrolls and an optional row of buttons that stays in view. It opens as
 * soon as it is rendered, so render it only while it should be open; `onClose` runs
 * however it is closed (the close button, Escape, a click on the dimmed page).
 *
 * While `locked` is set, Escape and a click outside do nothing, so work in progress
 * isn't lost to a stray click. The close button still works.
 */
export function Modal({
  title,
  subtitle,
  locked,
  footer,
  onClose,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  locked?: boolean;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Set while the dialog is being closed by the clean-up below and not by the person,
  // so that close is not passed on as theirs.
  const tidying = useRef(false);

  // A native dialog keeps focus inside, closes on Escape and dims the page behind it.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    // Start in the first field when there is one, not on the close button.
    element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    // Next.js keeps a page alive in the background after a navigation. A modal dialog
    // left open there would go on blocking the page that replaced it, so it is closed
    // whenever this component is put away.
    return () => {
      if (!element.open) return;
      tidying.current = true;
      element.close();
    };
  }, []);

  // Only ever rendered in the browser, after a click; this is for safety on the server.
  if (typeof document === "undefined") return null;

  /*
   * The dialog is put straight under <body>, not where the button that opened it
   * sits. A dialog holds headings and forms, which HTML does not allow inside a
   * paragraph or a button, and the button can be anywhere.
   */
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={() => {
        if (tidying.current) tidying.current = false;
        else onClose();
      }}
      onCancel={(event) => {
        if (locked) event.preventDefault();
      }}
      // The dialog's own box is filled by its parts, so a click that lands on it is on the dimmed page.
      onClick={(event) => {
        if (!locked && event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(46rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl shadow-ink/30 backdrop:bg-ink/45 backdrop:backdrop-blur-[2px] open:flex open:animate-rise motion-reduce:open:animate-none"
    >
      <header className="flex items-start justify-between gap-4 border-b border-line py-4 pr-3 pl-5 sm:pl-6">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight [overflow-wrap:anywhere]">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          title="Close"
          className={ICON_BUTTON}
        >
          <CloseIcon />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      {footer && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3.5 sm:px-6">
          {footer}
        </footer>
      )}
    </dialog>,
    document.body,
  );
}
