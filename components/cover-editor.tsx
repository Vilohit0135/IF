"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MinusIcon, PlusIcon } from "./icons";
import { Modal } from "./modal";
import { BUTTON_PRIMARY, BUTTON_QUIET, ICON_BUTTON } from "./ui";

/**
 * How a cover is cut from its image. `zoom` is relative to the size at which the image
 * just fills the 2:1 frame (1 = fills it); `x` and `y` are how far the image's centre
 * sits from the frame's centre, in pixels of the finished cover.
 */
export type CoverCrop = { zoom: number; x: number; y: number };

/** The finished cover: 2:1, as wide as the form ever makes a cover. */
const WIDTH = 1600;
const HEIGHT = 800;
const MAX_ZOOM = 4;
/** How far below "fits inside the frame" the image can be zoomed out. */
const MIN_ZOOM_OF_FIT = 0.6;
/** How much of the image's width (or height) a fading edge takes. */
const FADE_SHARE = 0.2;
/** The slider runs on a log scale, so each step feels like the same amount of zoom. */
const STEPS = 200;

const START: CoverCrop = { zoom: 1, x: 0, y: 0 };
/**
 * How wide the soft ground behind the image is worked out. Where the browser can't
 * blur a canvas, it is worked out smaller still, which blurs it on its own when stretched.
 */
const FILTERS = typeof window !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
const GROUND_WIDTH = FILTERS ? 200 : 48;

type Loaded = {
  image: ImageBitmap;
  /** The scale at which the image just fills the frame, and just fits inside it. */
  fill: number;
  fit: number;
  /** Scratch space for drawing the image before its edges are faded. */
  layer: HTMLCanvasElement;
  /** Small scratch canvases for the soft ground a faded edge fades into. */
  ground: HTMLCanvasElement;
  groundBlur: HTMLCanvasElement;
};

/**
 * A dialog for zooming and moving a cover image inside the card's 2:1 frame. When the
 * image is zoomed out so it no longer reaches an edge of the frame, that side of it
 * fades softly into its own edge colours, drawn out to the frame and blurred, instead
 * of stopping in a hard line.
 * "Use this" hands back the finished cover as a JPEG, ready to upload.
 */
export function CoverEditor({
  source,
  name,
  crop,
  onApply,
  onClose,
}: {
  /** The uncropped image: a chosen file, or the address of the saved cover. */
  source: Blob | string;
  name: string;
  /** Where the last crop of this image left off, to carry on from. */
  crop: CoverCrop | null;
  onApply: (file: File, crop: CoverCrop) => void;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [view, setView] = useState<CoverCrop>(crop ?? START);
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; from: CoverCrop } | null>(null);

  // Open the image once.
  useEffect(() => {
    let cancelled = false;
    let opened: ImageBitmap | null = null;
    (async () => {
      try {
        const blob =
          typeof source === "string"
            ? await fetch(source).then((response) => {
                if (!response.ok) throw new Error(String(response.status));
                return response.blob();
              })
            : source;
        opened = await createImageBitmap(blob);
        if (cancelled) return;
        const fill = Math.max(WIDTH / opened.width, HEIGHT / opened.height);
        const fit = Math.min(WIDTH / opened.width, HEIGHT / opened.height);
        const ready: Loaded = {
          image: opened,
          fill,
          fit,
          layer: makeCanvas(WIDTH, HEIGHT),
          ground: makeCanvas(GROUND_WIDTH, GROUND_WIDTH / 2),
          groundBlur: makeCanvas(GROUND_WIDTH, GROUND_WIDTH / 2),
        };
        setLoaded(ready);
        // A crop carried over from before is checked against this image.
        setView((current) => settleCrop(current, ready));
      } catch {
        if (!cancelled) setProblem("This image couldn't be opened here. Choose it again and try once more.");
      }
    })();
    return () => {
      cancelled = true;
      opened?.close();
    };
  }, [source]);

  const minZoom = loaded ? lowestZoom(loaded) : 0.5;

  function settle(next: CoverCrop): CoverCrop {
    return loaded ? settleCrop(next, loaded) : next;
  }

  /** Zooms about the middle of the frame, so what is in the middle stays there. */
  function zoomTo(zoom: number) {
    setView((current) => {
      const next = Math.min(MAX_ZOOM, Math.max(minZoom, zoom));
      const ratio = next / current.zoom;
      return settle({ zoom: next, x: current.x * ratio, y: current.y * ratio });
    });
  }


  // Redraw whenever the view changes.
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (loaded && context) drawCover(context, loaded, view);
  }, [loaded, view]);

  // The wheel zooms. React's own wheel handler can't stop the page scrolling, so this one is added by hand.
  useEffect(() => {
    const element = canvas.current;
    if (!element || !loaded) return;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      setView((current) => {
        const zoom = Math.min(MAX_ZOOM, Math.max(minZoom, current.zoom * Math.exp(-event.deltaY * 0.0015)));
        const ratio = zoom / current.zoom;
        return settle({ zoom, x: current.x * ratio, y: current.y * ratio });
      });
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, minZoom]);

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!loaded) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: view };
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    // From pixels on screen to pixels of the finished cover.
    const ratio = WIDTH / event.currentTarget.clientWidth;
    setView(
      settle({
        zoom: start.from.zoom,
        x: start.from.x + (event.clientX - start.x) * ratio,
        y: start.from.y + (event.clientY - start.y) * ratio,
      }),
    );
  }

  function endDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  function onKey(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 120 : 30;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (moves[event.key]) {
      event.preventDefault();
      const [dx, dy] = moves[event.key];
      setView((current) => settle({ ...current, x: current.x + dx, y: current.y + dy }));
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomTo(view.zoom * 1.1);
    } else if (event.key === "-") {
      event.preventDefault();
      zoomTo(view.zoom / 1.1);
    }
  }

  async function apply() {
    const element = canvas.current;
    if (!element || !loaded) return;
    setSaving(true);
    drawCover(element.getContext("2d")!, loaded, view);
    const blob = await new Promise<Blob | null>((resolve) => element.toBlob(resolve, "image/jpeg", 0.88));
    setSaving(false);
    if (!blob) {
      setProblem("The crop couldn't be saved. Try again.");
      return;
    }
    const base = name.replace(/\.[^.]+$/, "") || "cover";
    onApply(new File([blob], `${base}.jpg`, { type: "image/jpeg" }), view);
  }

  // The slider's position for a zoom, and back: a log scale between the two ends.
  const span = Math.log(MAX_ZOOM / minZoom);
  const sliderValue = Math.round((Math.log(view.zoom / minZoom) / span) * STEPS);
  const fitZoom = loaded ? loaded.fit / loaded.fill : 1;
  const isGif = typeof source !== "string" && source.type === "image/gif";

  return (
    <Modal
      title="Adjust the cover"
      subtitle="Drag to move the picture, and zoom to crop it. Where it doesn't reach the edge, it fades softly into the frame."
      onClose={onClose}
      footer={
        <>
          {isGif && <p className="text-xs text-subtle">A cropped GIF is saved as a still picture.</p>}
          <button type="button" onClick={onClose} className={`${BUTTON_QUIET} ml-auto`}>
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!loaded || saving}
            className={BUTTON_PRIMARY}
          >
            {saving ? "Saving…" : "Use this"}
          </button>
        </>
      }
    >
      <div className="relative overflow-hidden rounded-xl border border-line bg-ink">
        <canvas
          ref={canvas}
          width={WIDTH}
          height={HEIGHT}
          tabIndex={0}
          data-autofocus
          aria-label="Cover crop. Drag or use the arrow keys to move the picture; use plus and minus, or the wheel, to zoom."
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKey}
          className={`block aspect-[2/1] w-full touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
            loaded ? "cursor-grab active:cursor-grabbing" : ""
          }`}
        />
        {!loaded && (
          <div className="absolute inset-0 grid place-items-center text-sm text-white/70">
            {problem ?? "Opening the image…"}
          </div>
        )}
      </div>
      {loaded && problem && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {problem}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-56 flex-1 items-center gap-1">
          <button
            type="button"
            onClick={() => zoomTo(view.zoom / 1.15)}
            disabled={!loaded || view.zoom <= minZoom + 1e-6}
            aria-label="Zoom out"
            title="Zoom out"
            className={ICON_BUTTON}
          >
            <MinusIcon />
          </button>
          <input
            type="range"
            min={0}
            max={STEPS}
            value={sliderValue}
            disabled={!loaded}
            onChange={(event) => zoomTo(minZoom * Math.exp((Number(event.target.value) / STEPS) * span))}
            aria-label="Zoom"
            aria-valuetext={`${Math.round(view.zoom * 100)}% of filling the frame`}
            className="min-w-0 flex-1 accent-accent"
          />
          <button
            type="button"
            onClick={() => zoomTo(view.zoom * 1.15)}
            disabled={!loaded || view.zoom >= MAX_ZOOM - 1e-6}
            aria-label="Zoom in"
            title="Zoom in"
            className={ICON_BUTTON}
          >
            <PlusIcon />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView(settle({ zoom: 1, x: 0, y: 0 }))}
            disabled={!loaded}
            title="Zoom until the picture fills the whole frame"
            className={BUTTON_QUIET}
          >
            Fill
          </button>
          <button
            type="button"
            onClick={() => setView(settle({ zoom: fitZoom, x: 0, y: 0 }))}
            disabled={!loaded}
            title="Show the whole picture, with soft edges where it doesn't reach"
            className={BUTTON_QUIET}
          >
            Fit
          </button>
        </div>
      </div>
    </Modal>
  );
}

function lowestZoom(loaded: Loaded): number {
  return (MIN_ZOOM_OF_FIT * loaded.fit) / loaded.fill;
}

/**
 * Keeps the zoom in range and the image where it may go. A side of the image that is
 * wider (or taller) than the frame can't be pulled in from the frame's edge, so the
 * frame is always covered that way; a side that is narrower stays wholly in the frame.
 */
function settleCrop(next: CoverCrop, loaded: Loaded): CoverCrop {
  const zoom = Math.min(MAX_ZOOM, Math.max(lowestZoom(loaded), next.zoom));
  const scale = loaded.fill * zoom;
  const limitX = Math.abs(loaded.image.width * scale - WIDTH) / 2;
  const limitY = Math.abs(loaded.image.height * scale - HEIGHT) / 2;
  return {
    zoom,
    x: Math.min(limitX, Math.max(-limitX, next.x)),
    y: Math.min(limitY, Math.max(-limitY, next.y)),
  };
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

/**
 * The soft ground behind a zoomed-out image: each side's edge colours drawn straight
 * out to the frame's edge, then blurred, so a fading edge fades into its own colours.
 * Worked out small, where blurring is cheap, and stretched to the frame afterwards.
 */
function drawGround(
  context: CanvasRenderingContext2D,
  loaded: Loaded,
  left: number,
  top: number,
  width: number,
  height: number,
) {
  const { image, ground, groundBlur } = loaded;
  const small = ground.getContext("2d");
  const soft = groundBlur.getContext("2d");
  if (!small || !soft) return;
  const k = ground.width / WIDTH;
  const [x, y, w, h] = [left * k, top * k, width * k, height * k];
  const [right, bottom] = [x + w, y + h];
  const [fw, fh] = [ground.width, ground.height];
  // How much of the image's edge is averaged into each drawn-out strip.
  const sx = Math.max(1, Math.round(image.width * 0.02));
  const sy = Math.max(1, Math.round(image.height * 0.02));
  const [iw, ih] = [image.width, image.height];

  small.fillStyle = "#fff";
  small.fillRect(0, 0, fw, fh);
  small.imageSmoothingQuality = "high";
  small.drawImage(image, x, y, w, h);
  // The four sides, then the four corners.
  if (x > 0) small.drawImage(image, 0, 0, sx, ih, 0, y, x, h);
  if (right < fw) small.drawImage(image, iw - sx, 0, sx, ih, right, y, fw - right, h);
  if (y > 0) small.drawImage(image, 0, 0, iw, sy, x, 0, w, y);
  if (bottom < fh) small.drawImage(image, 0, ih - sy, iw, sy, x, bottom, w, fh - bottom);
  if (x > 0 && y > 0) small.drawImage(image, 0, 0, sx, sy, 0, 0, x, y);
  if (right < fw && y > 0) small.drawImage(image, iw - sx, 0, sx, sy, right, 0, fw - right, y);
  if (x > 0 && bottom < fh) small.drawImage(image, 0, ih - sy, sx, sy, 0, bottom, x, fh - bottom);
  if (right < fw && bottom < fh)
    small.drawImage(image, iw - sx, ih - sy, sx, sy, right, bottom, fw - right, fh - bottom);

  // Blurred while small. Drawn a little larger than its canvas, so the blur has no see-through rim.
  const pad = fw * 0.06;
  soft.clearRect(0, 0, fw, fh);
  if (FILTERS) soft.filter = `blur(${fw * 0.03}px)`;
  soft.drawImage(ground, -pad, -pad / 2, fw + pad * 2, fh + pad);
  if (FILTERS) soft.filter = "none";
  context.imageSmoothingQuality = "high";
  context.drawImage(groundBlur, 0, 0, WIDTH, HEIGHT);
}
/**
 * The fade's stops along one side of the image, eased (smoothstep) so it has no
 * visible start or end: transparent at the image's edge, solid `share` of the way in.
 */
function fadeGradient(
  context: CanvasRenderingContext2D,
  from: number,
  to: number,
  fadeStart: boolean,
  fadeEnd: boolean,
  share: number,
  vertical: boolean,
) {
  const gradient = vertical
    ? context.createLinearGradient(0, from, 0, to)
    : context.createLinearGradient(from, 0, to, 0);
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const alpha = t * t * (3 - 2 * t);
    gradient.addColorStop(share * t, `rgba(0,0,0,${fadeStart ? alpha : 1})`);
    gradient.addColorStop(1 - share * t, `rgba(0,0,0,${fadeEnd ? alpha : 1})`);
  }
  return gradient;
}

/** Draws the cover as it will be saved: backdrop, then the image with any loose edges faded. */
function drawCover(context: CanvasRenderingContext2D, loaded: Loaded, view: CoverCrop) {
  const { image, fill, layer } = loaded;
  const scale = fill * view.zoom;
  const width = image.width * scale;
  const height = image.height * scale;
  const left = WIDTH / 2 + view.x - width / 2;
  const top = HEIGHT / 2 + view.y - height / 2;

  // A side fades only when it stops short of the frame's edge.
  const slack = 0.5;
  const fadeLeft = left > slack;
  const fadeRight = left + width < WIDTH - slack;
  const fadeTop = top > slack;
  const fadeBottom = top + height < HEIGHT - slack;

  context.globalCompositeOperation = "source-over";
  context.imageSmoothingQuality = "high";
  if (!fadeLeft && !fadeRight && !fadeTop && !fadeBottom) {
    context.drawImage(image, left, top, width, height);
    return;
  }
  drawGround(context, loaded, left, top, width, height);

  const scratch = layer.getContext("2d");
  if (!scratch) return;
  scratch.globalCompositeOperation = "source-over";
  scratch.clearRect(0, 0, WIDTH, HEIGHT);
  scratch.imageSmoothingQuality = "high";
  scratch.drawImage(image, left, top, width, height);
  // Keep the image only as solid as the gradient: its loose edges go clear.
  scratch.globalCompositeOperation = "destination-in";
  if (fadeLeft || fadeRight) {
    scratch.fillStyle = fadeGradient(scratch, left, left + width, fadeLeft, fadeRight, FADE_SHARE, false);
    scratch.fillRect(0, 0, WIDTH, HEIGHT);
  }
  if (fadeTop || fadeBottom) {
    scratch.fillStyle = fadeGradient(scratch, top, top + height, fadeTop, fadeBottom, FADE_SHARE, true);
    scratch.fillRect(0, 0, WIDTH, HEIGHT);
  }
  scratch.globalCompositeOperation = "source-over";
  context.drawImage(layer, 0, 0);
}
