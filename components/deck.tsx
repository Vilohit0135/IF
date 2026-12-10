"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import type { IdeaCardData } from "@/lib/types";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";
import { IdeaCard } from "./idea-card";
import { IdeaTile } from "./idea-tile";

// Cards drawn on each side of the middle one: the side card, two more behind it,
// and an invisible one that the next card fades in from.
const REACH = 4;
// A drag has to travel this far sideways before it takes over from a click.
const DRAG_START_PX = 8;
// A flick faster than this (px per ms) moves one card even if it was short.
const FLICK_SPEED = 0.35;

/** Wraps `value` into 0..size-1, for negative values too. */
export function wrap(value: number, size: number) {
  return ((value % size) + size) % size;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

// After a swipe the cards glide into place like a spring with no bounce, starting at
// the finger's own speed so letting go doesn't jolt them. This sets how briskly
// (per second): the cards come to rest in about 0.7 s. Lower is slower and softer.
const SETTLE_SPRING = 9;
// The fastest the cards set off when let go, in cards per second.
const MAX_RELEASE_SPEED = 6;

/** The deck's measurements, as globals.css works them out for the current screen. */
type Geometry = {
  step: number;
  pileStep: number;
  drop: number;
  pileDrop: number;
  tilt: number;
  pileTilt: number;
  k: number;
};

function readGeometry(stage: HTMLElement): Geometry {
  const style = getComputedStyle(stage);
  const read = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  return {
    step: read("--step"),
    pileStep: read("--pile-step"),
    drop: read("--drop"),
    pileDrop: read("--pile-drop"),
    tilt: read("--tilt"),
    pileTilt: read("--pile-tilt"),
    k: read("--k") || 1,
  };
}

/**
 * Puts every card where it sits when the deck is `shift` cards off its resting place.
 * It is the pose `.deck-slot` works out in globals.css, done here as plain numbers
 * and written straight onto each card: a phone keeps up with that on every frame of
 * a drag, which it could not with the CSS version.
 */
function poseCards(stage: HTMLElement, shift: number, geometry: Geometry) {
  const { step, pileStep, drop, pileDrop, tilt, pileTilt, k } = geometry;
  for (const slot of stage.querySelectorAll<HTMLElement>(":scope > .deck-slot")) {
    const d = Number(slot.style.getPropertyValue("--i")) + shift;
    const n = clamp(d, -1, 1);
    const f = clamp(d - n, -3, 3);
    const an = Math.abs(n);
    const af = Math.abs(f);
    const style = slot.style;
    style.transform =
      `translate(${n * step + f * pileStep}px, ${an * drop + af * pileDrop}px) ` +
      `rotate(${n * tilt + f * pileTilt}deg) scale(${1 - an * (1 - k)})`;
    style.opacity = String(clamp(3 - af, 0, 1));
    style.zIndex = String(Math.round(100 - (an + af) * 10));
    const full = slot.querySelector<HTMLElement>(":scope > .deck-full");
    if (full) full.style.opacity = String(clamp(2 - 2 * an, 0, 1));
    const compact = slot.querySelector<HTMLElement>(":scope > .deck-compact");
    if (compact) {
      compact.style.opacity = String(clamp(2.5 * an - 0.75, 0, 1));
      compact.style.setProperty("--veil", String(an * 0.1 + af * 0.24));
    }
  }
}

/** Hands every card back to CSS. */
function unposeCards(stage: HTMLElement) {
  for (const slot of stage.querySelectorAll<HTMLElement>(":scope > .deck-slot")) {
    slot.style.removeProperty("transform");
    slot.style.removeProperty("opacity");
    slot.style.removeProperty("z-index");
    slot.querySelector<HTMLElement>(":scope > .deck-full")?.style.removeProperty("opacity");
    const compact = slot.querySelector<HTMLElement>(":scope > .deck-compact");
    compact?.style.removeProperty("opacity");
    compact?.style.removeProperty("--veil");
  }
}

type Drag = {
  pointer: number;
  startX: number;
  startY: number;
  /** How many pixels of travel move the deck by one card. */
  cardPx: number;
  dragging: boolean;
  /** How far the cards already were from their places when the finger came down, in cards. */
  base: number;
  /** How far the drag has moved the deck, in cards. */
  offset: number;
  frame: number | null;
  geometry: Geometry | null;
  lastX: number;
  lastTime: number;
  /** Sideways speed in px per ms, smoothed over the last few moves. */
  speed: number;
};

/**
 * The card deck: one full card in the middle, a tilted pile of compact cards on
 * each side. The deck is a loop, so `active` simply keeps counting past either end
 * and every position shows the idea it wraps round to.
 *
 * Each card's pose comes from its distance to the middle (see `.deck` in
 * globals.css), so moving on is just a change of `active`: CSS carries every card
 * to its new place. A drag, and the settling after it, place the cards from script
 * instead (`poseCards`), as that is the part a phone has to redo on every frame.
 */
export function Deck({
  ideas,
  signedIn,
  active,
  onMove,
}: {
  ideas: IdeaCardData[];
  signedIn: boolean;
  active: number;
  /** Move on by this many cards; negative goes back. */
  onMove: (cards: number) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);
  // The cards gliding into place after a drag or an arrow: how far off they still
  // are, in cards, and how fast they are moving, in cards per second.
  const settling = useRef<{ frame: number; shift: number; velocity: number } | null>(null);
  const height = useRef<number | null>(null);
  const heightChange = useRef<Animation | null>(null);

  const count = ideas.length;
  const reach = count > 1 ? REACH : 0;
  const current = wrap(active, count);

  // The deck is as tall as its middle card, so it changes height from card to card.
  // Ease that change, so what sits below the deck glides instead of jumping.
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    // A button or key press while the cards settle: let CSS take them from here.
    stopSettling(element);
    const running = heightChange.current?.playState === "running";
    const from = running ? element.offsetHeight : height.current;
    heightChange.current?.cancel();
    const to = element.offsetHeight;
    height.current = to;
    if (from && to && from !== to && !prefersReducedMotion()) {
      heightChange.current = element.animate(
        [{ height: `${from}px` }, { height: `${to}px` }],
        { duration: 450, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
  }, [active]);

  // Decode the pictures of the middle card and its neighbours ahead of time. A picture that has never
  // been shown (the full face of a side card is hidden until it comes to the middle)
  // is otherwise decoded only as it fades in, and a phone shows a blank card meanwhile.
  useEffect(() => {
    const images = stage.current?.querySelectorAll<HTMLImageElement>(".deck-slot[data-near] img");
    images?.forEach((image) => image.decode().catch(() => {}));
  }, [active, ideas]);

  // Keep the known height current when it changes for other reasons: a new comment, a resized window.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (heightChange.current?.playState !== "running") height.current = element.offsetHeight;
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      const frame = drag.current?.frame;
      if (frame != null) cancelAnimationFrame(frame);
      if (settling.current) cancelAnimationFrame(settling.current.frame);
    };
  }, []);

  // A sideways swipe on a trackpad moves one card. React's wheel listeners can't
  // call preventDefault, which is needed to keep the browser's own back/forward swipe out of it.
  useEffect(() => {
    const element = stage.current;
    if (!element || count < 2) return;
    let travelled = 0;
    let lastTime = 0;
    let restUntil = 0;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (event.timeStamp - lastTime > 150) travelled = 0;
      lastTime = event.timeStamp;
      // One swipe keeps sending movement for a while after the fingers lift; sit that out.
      if (event.timeStamp < restUntil) return;
      travelled += event.deltaX;
      if (Math.abs(travelled) > 50) {
        onMove(travelled > 0 ? 1 : -1);
        travelled = 0;
        restUntil = event.timeStamp + 600;
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [count, onMove]);

  /** Stops a glide where it is; returns how far off the cards were left and their speed. */
  function stopSettling(element: HTMLElement) {
    const run = settling.current;
    if (!run) return { shift: 0, velocity: 0 };
    cancelAnimationFrame(run.frame);
    settling.current = null;
    unposeCards(element);
    delete element.dataset.held;
    return { shift: run.shift, velocity: run.velocity };
  }

  /**
   * Glides the cards from `from` cards off their places back into them, setting off
   * at `speed` (cards per second, the finger's speed when it lifted).
   */
  function settle(element: HTMLElement, from: number, speed: number, geometry: Geometry) {
    const done = () => {
      settling.current = null;
      unposeCards(element);
      delete element.dataset.held;
    };
    if ((from === 0 && speed === 0) || prefersReducedMotion()) return done();
    const start = performance.now();
    const w = SETTLE_SPRING;
    // A critically damped spring: x(t) = (x0 + (v0 + w·x0)·t)·e^(−w·t).
    const b = speed + w * from;
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const decay = Math.exp(-w * t);
      const shift = (from + b * t) * decay;
      const velocity = (speed - w * b * t) * decay;
      poseCards(element, shift, geometry);
      if ((Math.abs(shift) < 0.002 && Math.abs(velocity) < 0.05) || t > 2) return done();
      settling.current = { frame: requestAnimationFrame(frame), shift, velocity };
    };
    settling.current = { frame: requestAnimationFrame(frame), shift: from, velocity: speed };
  }

  /**
   * Moves on by `cards` with the same glide a swipe ends in. Phones use this for the
   * arrows: CSS's own move, with its dealt-hand stagger, is too heavy for them to
   * draw smoothly. Taps in quick succession carry the cards on without a stop.
   */
  function glide(cards: number) {
    const element = stage.current;
    if (!element || drag.current?.dragging) return;
    if (prefersReducedMotion() || !window.matchMedia("(pointer: coarse)").matches) return onMove(cards);
    const { shift, velocity } = stopSettling(element);
    const geometry = readGeometry(element);
    element.dataset.held = "";
    flushSync(() => onMove(cards));
    // Seen from their new places, the cards start where they were.
    poseCards(element, shift + cards, geometry);
    settle(element, shift + cards, velocity, geometry);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Arrow keys move the caret while someone is typing a comment.
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    // The card that had focus is about to step aside; keep focus in the deck so the next key press still lands here.
    stage.current?.focus({ preventScroll: true });
    onMove(event.key === "ArrowLeft" ? -1 : 1);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (count < 2 || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    // Dragging inside a text field selects text.
    if ((event.target as HTMLElement).closest("input, textarea, select")) return;
    const slot = event.currentTarget.querySelector<HTMLElement>(".deck-slot");
    drag.current = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      cardPx: (slot?.offsetWidth ?? 400) * 0.8,
      dragging: false,
      base: 0,
      offset: 0,
      frame: null,
      geometry: null,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const element = event.currentTarget;
    if (!state || state.pointer !== event.pointerId) return;
    const travelled = event.clientX - state.startX;

    if (!state.dragging) {
      if (Math.abs(travelled) < DRAG_START_PX) return;
      if (Math.abs(travelled) < Math.abs(event.clientY - state.startY)) {
        drag.current = null; // moving up or down: not ours
        return;
      }
      state.dragging = true;
      element.setPointerCapture(event.pointerId);
      // Catch the cards where a settle has got them to, if one is still running.
      state.base = stopSettling(element).shift;
      state.geometry = readGeometry(element);
      element.dataset.dragging = "";
      element.dataset.held = "";
      window.getSelection()?.removeAllRanges();
    }

    const elapsed = event.timeStamp - state.lastTime;
    if (elapsed > 0) {
      state.speed = 0.7 * ((event.clientX - state.lastX) / elapsed) + 0.3 * state.speed;
      state.lastX = event.clientX;
      state.lastTime = event.timeStamp;
    }
    state.offset = clamp(state.base + travelled / state.cardPx, -2.5, 2.5);
    if (state.frame === null) {
      state.frame = requestAnimationFrame(() => {
        state.frame = null;
        if (state.geometry) poseCards(element, state.offset, state.geometry);
      });
    }
  }

  function endDrag(event: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const state = drag.current;
    const element = event.currentTarget;
    if (!state || state.pointer !== event.pointerId) return;
    drag.current = null;
    if (!state.dragging) return;

    if (state.frame !== null) cancelAnimationFrame(state.frame);
    const dragged = state.offset;
    const geometry = state.geometry ?? readGeometry(element);
    // Dragging left (negative) brings the next card in.
    let cards = cancelled ? 0 : Math.round(-dragged);
    if (!cancelled && cards === 0 && Math.abs(state.speed) > FLICK_SPEED) {
      cards = state.speed < 0 ? 1 : -1;
    }

    // The click that follows a drag isn't meant for whatever is under the pointer.
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 80);

    delete element.dataset.dragging;
    // Measured from the cards' new places, they are this far off when the finger lifts.
    let left = dragged;
    if (cards !== 0) {
      left = dragged + cards;
      flushSync(() => onMove(cards));
      // Place the cards that just arrived at the ends before the screen is drawn.
      poseCards(element, left, geometry);
    }
    // Carry on at the finger's speed, unless it had stopped before lifting.
    const stillFor = event.timeStamp - state.lastTime;
    const speed =
      cancelled || stillFor > 100
        ? 0
        : clamp((state.speed / state.cardPx) * 1000, -MAX_RELEASE_SPEED, MAX_RELEASE_SPEED);
    // The cards are already moving with the finger, so they all glide in together.
    settle(element, left, speed, geometry);
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!justDragged.current) return;
    event.preventDefault();
    event.stopPropagation();
  }

  const positions = Array.from({ length: 2 * reach + 1 }, (_, slot) => active - reach + slot);

  return (
    <div
      ref={stage}
      tabIndex={-1}
      className="deck"
      role="group"
      aria-roledescription="carousel"
      aria-label="Ideas"
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={(event) => {
        if (!drag.current?.dragging) endDrag(event, true);
      }}
      onPointerUp={(event) => endDrag(event, false)}
      onPointerCancel={(event) => endDrag(event, true)}
      // On touch the card under the finger holds the pointer until the deck takes it, and
      // that hand-over bubbles up here as a lost capture too: only the deck's own loss ends a drag.
      onLostPointerCapture={(event) => {
        if (event.target === event.currentTarget) endDrag(event, true);
      }}
      onClickCapture={handleClickCapture}
      // Stops the browser picking up a link or picture as something to drag away.
      onDragStart={(event) => event.preventDefault()}
    >
      {positions.map((position) => {
        const offset = position - active;
        const distance = Math.abs(offset);
        const idea = ideas[wrap(position, count)];
        const isActive = offset === 0;
        return (
          <div
            key={position}
            className="deck-slot"
            data-active={isActive ? "" : undefined}
            data-near={distance <= 1 ? "" : undefined}
            style={
              {
                "--i": offset,
                "--rank": Math.min(distance, 3),
                "--zi": REACH + 1 - distance,
              } as CSSProperties
            }
            // The cards at the sides are scenery: only the middle one is announced and can be used.
            role={isActive ? "group" : undefined}
            aria-roledescription={isActive ? "slide" : undefined}
            aria-label={isActive ? `${current + 1} of ${count}: ${idea.name}` : undefined}
            aria-hidden={isActive ? undefined : true}
          >
            {/* The side cards keep their full face ready, so it can fade in on the way to the middle. */}
            {distance <= 1 && (
              <div className="deck-full" inert={!isActive}>
                <IdeaCard idea={idea} signedIn={signedIn} eagerCover={position === 0} featured />
              </div>
            )}
            {count > 1 && (
              // A click on a card at the side brings it to the middle.
              <div className="deck-compact" aria-hidden="true" onClick={() => onMove(offset)}>
                <IdeaTile idea={idea} glass preview />
              </div>
            )}
          </div>
        );
      })}

      {count > 1 && (
        <>
          {/* On a phone both arrows are black outlines, kept clear of the screen's edges. */}
          <button
            type="button"
            aria-label="Previous idea"
            onClick={() => glide(-1)}
            className="deck-arrow left-[max(calc(50%-var(--main-w)/2),1.5rem)] grid size-10 place-items-center rounded-full border-[1.5px] border-ink bg-surface/90 text-ink shadow-md shadow-ink/10 transition-colors md:border md:border-line md:bg-surface md:text-muted md:hover:text-accent-strong"
          >
            <ChevronLeftIcon width={18} height={18} />
          </button>
          <button
            type="button"
            aria-label="Next idea"
            onClick={() => glide(1)}
            className="deck-arrow left-[min(calc(50%+var(--main-w)/2),calc(100%-1.5rem))] grid size-10 place-items-center rounded-full border-[1.5px] border-ink bg-surface/90 text-ink shadow-md shadow-ink/10 transition-colors md:border-0 md:bg-accent md:text-white md:shadow-accent/30 md:hover:bg-accent-strong"
          >
            <ChevronRightIcon width={18} height={18} />
          </button>
        </>
      )}
    </div>
  );
}
