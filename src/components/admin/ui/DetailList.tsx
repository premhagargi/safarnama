import type { ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";

export type DetailItem = { label: string; value: ReactNode; wide?: boolean };

/**
 * Label/value pairs for drawers and detail pages, one per line: the label on the left,
 * the value beside it, like a settings list. Reads in one sweep instead of stacked pairs.
 * `columns` is kept for callers; every list is one column now.
 */
export function DetailList({
  items,
  className,
}: {
  items: DetailItem[];
  columns?: 1 | 2;
  className?: string;
}) {
  return (
    <dl className={cn("grid grid-cols-[minmax(5.5rem,30%)_minmax(0,1fr)] sm:grid-cols-[9.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px]", className)}>
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="py-px text-stone-500">{item.label}</dt>
          <dd className="min-w-0 break-words py-px text-stone-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Section heading inside a drawer or detail page. */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-stone-500">{children}</h3>
      {action}
    </div>
  );
}

/**
 * One part of a record inside a drawer (guest, trip, payments, notes): a short heading and
 * its content, set apart from the next part by a hairline, not a box inside a box.
 * `flush` lets lists run to the drawer's edges.
 */
export function DrawerSection({
  title,
  action,
  flush = false,
  children,
  className,
  "aria-label": ariaLabel,
}: {
  title: ReactNode;
  action?: ReactNode;
  flush?: boolean;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <section aria-label={ariaLabel} className={cn("my-0! border-b border-stone-100 py-4 first:pt-1 last:border-b-0", className)}>
      <div className="mb-2.5 flex min-h-7 items-center justify-between gap-3">
        <h3 className="text-[13px] font-semibold text-stone-900">{title}</h3>
        {action}
      </div>
      <div className={flush ? "-mx-4 sm:-mx-5" : undefined}>{children}</div>
    </section>
  );
}
