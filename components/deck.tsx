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

type Drag = {
  pointer: number;
  startX: number;
  startY: number;
  /** How many pixels of travel move the deck by one card. */
  cardPx: number;
  dragging: boolean;
  offset: number;
  frame: number | null;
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
 * to its new place.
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
  // Where a just-released drag left the cards, measured from their new places.
  const released = useRef<number | null>(null);
  const justDragged = useRef(false);
  // Puts the dealt-hand stagger back once the cards have settled after a drag.
  const settle = useRef<number | null>(null);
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
    // Hand a released drag over in the same step as the new positions, so no card jumps.
    if (released.current !== null) {
      element.style.setProperty("--drag", String(released.current));
      released.current = null;
    }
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
      if (settle.current !== null) window.clearTimeout(settle.current);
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
      offset: 0,
      frame: null,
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
      element.dataset.dragging = "";
      if (settle.current !== null) window.clearTimeout(settle.current);
      window.getSelection()?.removeAllRanges();
    }

    const elapsed = event.timeStamp - state.lastTime;
    if (elapsed > 0) {
      state.speed = 0.7 * ((event.clientX - state.lastX) / elapsed) + 0.3 * state.speed;
      state.lastX = event.clientX;
      state.lastTime = event.timeStamp;
    }
    state.offset = Math.max(-2.5, Math.min(2.5, travelled / state.cardPx));
    if (state.frame === null) {
      state.frame = requestAnimationFrame(() => {
        state.frame = null;
        element.style.setProperty("--drag", String(state.offset));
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
    element.style.setProperty("--drag", String(dragged));
    // Dragging left (negative) brings the next card in.
    let cards = cancelled ? 0 : Math.round(-dragged);
    if (!cancelled && cards === 0 && Math.abs(state.speed) > FLICK_SPEED) {
      cards = state.speed < 0 ? 1 : -1;
    }

    // The click that follows a drag isn't meant for whatever is under the pointer.
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 80);

    // The cards are already moving with the finger, so they carry on together
    // instead of setting off one after another as they do for a button press.
    element.style.setProperty("--stagger", "0ms");
    settle.current = window.setTimeout(() => {
      settle.current = null;
      element.style.removeProperty("--stagger");
    }, 700);
    if (cards !== 0) {
      released.current = dragged + cards;
      flushSync(() => onMove(cards));
    } else {
      // Resolve the final drag pose before enabling the transition back.
      const slot = element.querySelector(".deck-slot[data-active]");
      if (slot) getComputedStyle(slot).getPropertyValue("--d");
    }
    // With the hold released, every card eases from where the drag left it to its place.
    delete element.dataset.dragging;
    element.style.setProperty("--drag", "0");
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
          <button
            type="button"
            aria-label="Previous idea"
            onClick={() => onMove(-1)}
            className="deck-arrow left-[calc(50%-var(--main-w)/2)] hidden size-10 place-items-center rounded-full border border-line bg-surface text-muted shadow-md shadow-ink/10 transition-colors hover:text-accent-strong md:grid"
          >
            <ChevronLeftIcon width={18} height={18} />
          </button>
          <button
            type="button"
            aria-label="Next idea"
            onClick={() => onMove(1)}
            className="deck-arrow left-[calc(50%+var(--main-w)/2)] hidden size-10 place-items-center rounded-full bg-accent text-white shadow-md shadow-accent/30 transition-colors hover:bg-accent-strong md:grid"
          >
            <ChevronRightIcon width={18} height={18} />
          </button>
        </>
      )}
    </div>
  );
}
