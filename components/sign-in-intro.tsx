"use client";

import { useEffect, useRef } from "react";

const INTRO_DURATION_MS = 4_000;

export function SignInIntro({ next }: { next: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // A full page load, not a client-side jump: the browser's page cache can still
    // hold what the destination answered before sign-in (a redirect back to sign-in).
    const continueToDestination = () => window.location.replace(next);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      continueToDestination();
      return;
    }

    let active = true;
    let timer = window.setTimeout(continueToDestination, 8_000);
    video.play().then(
      () => {
        if (!active) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(continueToDestination, INTRO_DURATION_MS);
      },
      () => {
        if (!active) return;
        window.clearTimeout(timer);
        continueToDestination();
      },
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [next]);

  return (
    <video
      ref={videoRef}
      src="/Video%20Project.mp4"
      playsInline
      muted
      preload="none"
      aria-hidden="true"
      className="block size-full object-cover"
    />
  );
}
