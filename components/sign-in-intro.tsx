"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const INTRO_DURATION_MS = 4_000;

export function SignInIntro({ next }: { next: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.replace(next);
      return;
    }

    const continueToDestination = () => router.replace(next);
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
  }, [next, router]);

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
