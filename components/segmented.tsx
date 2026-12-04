"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { NUMBER } from "./ui";

type Option<T extends string> = {
  id: T;
  label: string;
  icon?: ReactNode;
  /** A figure shown after the label, such as how many items the option holds. */
  count?: number;
};

type SegmentedProps<T extends string> = {
  /** What the group of buttons chooses, for screen readers. */
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** "solid" fills the chosen option with the accent colour; "soft" only tints it. */
  tone?: "solid" | "soft";
};

const TONES = {
  solid: { highlight: "bg-accent shadow-sm shadow-accent/30", chosen: "text-white" },
  soft: { highlight: "bg-accent-soft", chosen: "text-accent-strong" },
};

/** A row of options where a highlight slides to the chosen one. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  tone = "soft",
}: SegmentedProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const highlight = useRef<HTMLSpanElement>(null);

  // The highlight is placed by measuring the chosen button. Until that has happened
  // (in the server's HTML, say) the chosen button carries the highlight itself, so
  // nothing shifts when the page becomes interactive.
  useLayoutEffect(() => {
    const element = group.current;
    const mark = highlight.current;
    if (!element || !mark) return;
    const place = () => {
      const chosen = element.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!chosen || chosen.offsetWidth === 0) return; // hidden, as on a page kept in the background
      mark.style.translate = `${chosen.offsetLeft}px 0`;
      mark.style.width = `${chosen.offsetWidth}px`;
      if (element.dataset.ready === undefined) {
        void mark.offsetWidth; // settle the first position before the slide animation switches on
        element.dataset.ready = "";
      }
    };
    place();
    // Button widths change when the web font arrives and when counts change.
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => observer.disconnect();
  }, [value]);

  const tones = TONES[tone];

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      className="group relative inline-flex rounded-xl border border-line bg-surface p-1 text-sm"
    >
      <span
        ref={highlight}
        aria-hidden="true"
        className={`invisible absolute inset-y-1 left-0 rounded-lg ease-out group-data-ready:visible group-data-ready:transition-[translate,width] group-data-ready:duration-300 motion-reduce:transition-none ${tones.highlight}`}
      />
      {options.map((option) => {
        const chosen = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={chosen}
            onClick={(event) => {
              onChange(option.id);
              event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
            className={`relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap transition-colors ${
              chosen
                ? `${tones.chosen} ${tones.highlight} group-data-ready:bg-transparent group-data-ready:shadow-none`
                : "text-muted hover:text-ink"
            }`}
          >
            {option.icon}
            {option.label}
            {option.count !== undefined && (
              <span className={`text-xs ${NUMBER} ${chosen ? "opacity-80" : "text-subtle"}`}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
