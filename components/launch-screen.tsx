"use client";

import { useEffect } from "react";

/**
 * What shows while an idea's app is being opened: the idea's tile with a ring pulsing
 * out of it and a bar that keeps moving. With a `url`, it sends the browser there as
 * soon as it is on screen; the browser keeps showing it until the app's first page is
 * ready, so there is no blank moment in between. Without one (while the server is
 * still checking who is launching what), it only shows.
 */
export function LaunchScreen({ name, url }: { name?: string; url?: string }) {
  useEffect(() => {
    // Replace, not push: Back from the app returns to the page Launch was pressed on.
    if (url) window.location.replace(url);
  }, [url]);

  const host = url && URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, "") : null;

  return (
    <div role="status" className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
      <div className="relative grid size-16 place-items-center">
        <span aria-hidden="true" className="launch-ring absolute inset-0 rounded-2xl bg-accent" />
        <span
          aria-hidden="true"
          className="relative grid size-16 place-items-center rounded-2xl bg-accent text-2xl font-semibold text-white shadow-lg shadow-accent/30"
        >
          {name ? name.trim().slice(0, 1).toUpperCase() : ""}
        </span>
      </div>
      <p className="mt-6 text-lg font-semibold tracking-tight">{name ? `Opening ${name}` : "Opening the app"}</p>
      <p className="mt-1 h-5 text-sm text-muted">{host ? `Taking you to ${host}` : ""}</p>
      <div aria-hidden="true" className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-accent-soft">
        <div className="launch-bar h-full w-2/5 rounded-full bg-accent" />
      </div>
      {url && (
        // Only if the browser didn't move on by itself, a few seconds later.
        <a href={url} className="launch-late mt-6 text-sm font-medium text-accent-strong hover:text-ink">
          Not opening? Continue to the app
        </a>
      )}
    </div>
  );
}
