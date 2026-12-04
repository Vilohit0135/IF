import { SCORE_BANDS, scoreBand, type ScoreBand } from "@/lib/idea-rules";
import { SCORE_BADGE, SCORE_FILL, SCORE_TRACK } from "./ui";

const BAND_LABELS = Object.fromEntries(
  SCORE_BANDS.map(({ band, label }) => [band, label]),
) as Record<ScoreBand, string>;

/** The word for a mark's band: "High", "Moderate" or "Low". */
export function bandLabel(mark: number): string {
  return BAND_LABELS[scoreBand(mark)];
}

/**
 * A bar from 0 to 100 for one mark. The bar takes the mark's colour and the groove
 * behind it a pale step of the same colour, so the band reads along its whole length.
 * It starts square at zero and ends rounded at the mark.
 */
export function Meter({ mark }: { mark: number | null }) {
  const band = mark === null ? null : scoreBand(mark);
  return (
    <span
      aria-hidden="true"
      className={`block h-2 overflow-hidden rounded-r-full ${band ? SCORE_TRACK[band] : "bg-line"}`}
    >
      {band && (
        <span
          className={`block h-full rounded-r-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${SCORE_FILL[band]}`}
          style={{ width: `${mark}%` }}
        />
      )}
    </span>
  );
}

/** A mark's band as a small pill with a dot: the word carries the meaning, the colour repeats it. */
export function BandPill({ mark }: { mark: number }) {
  const band = scoreBand(mark);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${SCORE_BADGE[band]}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${SCORE_FILL[band]}`} />
      {BAND_LABELS[band]}
    </span>
  );
}

/** What the three colours mean, for the foot of anything that shows marks. */
export function BandLegend({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-subtle ${className}`}>
      {SCORE_BANDS.map(({ band, label, range }) => (
        <li key={band} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-2.5 rounded-sm ${SCORE_FILL[band]}`} />
          <span className="font-medium text-muted">{label}</span>
          {range}
        </li>
      ))}
    </ul>
  );
}
