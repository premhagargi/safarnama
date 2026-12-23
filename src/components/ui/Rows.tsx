import type { ReactNode } from "react";

/** Quiet rows: what it is, then what it means. Ordered when the rows happen one after another. */
export function Rows({ items, ordered = false }: { items: readonly (readonly [ReactNode, ReactNode])[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";
  return (
    <List className="grid">
      {items.map(([k, v], i) => (
        <li key={i} className="grid gap-1 border-b border-paper-line/70 py-5 first:pt-0 last:border-b-0 sm:grid-cols-[13rem_1fr] sm:gap-6 lg:first:pt-2">
          <h3 className="text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">{k}</h3>
          <p className="max-w-[56ch] text-[1.0625rem] leading-normal text-ink-soft">{v}</p>
        </li>
      ))}
    </List>
  );
}

/** A section with its heading on the left and its content on the right on wide screens. */
export function SplitSection({ id, title, intro, className = "", children }: { id: string; title: string; intro?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} className={`bg-paper-0 py-16 lg:py-28 ${className}`}>
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-6 px-5 md:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-24 xl:px-14">
        <div className="grid content-start gap-3">
          <h2 id={`${id}-h`} className="h-section text-ink">{title}</h2>
          {intro ? <p className="max-w-[40ch] text-base leading-normal text-ink-soft lg:text-lg">{intro}</p> : null}
        </div>
        {children}
      </div>
    </section>
  );
}
