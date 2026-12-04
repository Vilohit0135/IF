type CoverProps = {
  alias: string;
  name: string;
  coverUrl: string | null;
  tags?: string[];
  /** Load right away instead of lazily; use for the image the page opens on. */
  eager?: boolean;
  className?: string;
};

/**
 * The wide (2:1) picture at the top of an idea. Ideas without an uploaded image get
 * a generated cover whose colour is derived from the alias, so it stays stable.
 */
export function Cover({ alias, name, coverUrl, tags = [], eager, className = "" }: CoverProps) {
  let hash = 0;
  for (const char of alias) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  const tone = 29 + (hash % 15);

  return (
    <div className={`@container relative aspect-[2/1] overflow-hidden bg-ink ${className}`}>
      {coverUrl ? (
        // Covers are served from our own database route, so next/image adds nothing here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt=""
          loading={eager ? "eager" : "lazy"}
          draggable={false}
          className="size-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="relative grid size-full place-items-center"
          style={{
            background: `radial-gradient(120% 90% at 85% 0%, rgb(255 255 255 / 0.24), transparent 60%), linear-gradient(135deg, #212121, hsl(35 7% ${tone}%))`,
          }}
        >
          {/* A fine dot grid that fades out towards the corner, so the cover isn't a flat gradient. */}
          <div className="absolute inset-0 [background-image:radial-gradient(rgb(255_255_255/0.2)_1px,transparent_1.5px)] [background-size:16px_16px] [mask-image:linear-gradient(120deg,black,transparent_65%)]" />
          <span className="relative select-none text-[clamp(2.25rem,16cqw,6rem)] font-semibold leading-none tracking-tight text-white/20">
            {name.trim().slice(0, 1).toUpperCase()}
          </span>
        </div>
      )}

      {tags.length > 0 && (
        <ul className="absolute inset-x-3 bottom-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className="rounded-md bg-ink/70 px-2 py-1 text-[11px] font-medium leading-none text-white backdrop-blur"
            >
              {tag}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
