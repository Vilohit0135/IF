"use client";

import { useState } from "react";
import { CheckIcon, LinkIcon } from "./icons";
import { PILL } from "./ui";

/** Copies the idea's link so it can be pasted into chat or email. */
export function ShareButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be blocked; the link is still in the address bar.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Link copied" : "Copy link"}
      title={copied ? "Link copied" : "Copy link"}
      className={`${PILL} ${copied ? "border-success/30 bg-success-soft text-success" : ""}`}
    >
      {copied ? <CheckIcon /> : <LinkIcon />}
    </button>
  );
}
