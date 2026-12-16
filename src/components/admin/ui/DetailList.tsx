import type { ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";

export type DetailItem = { label: string; value: ReactNode; wide?: boolean };

/** Label/value pairs for drawers and detail pages. */
export function DetailList({
  items,
  columns = 2,
  className,
}: {
  items: DetailItem[];
  columns?: 1 | 2;
  className?: string;
}) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3.5", columns === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1", className)}>
      {items.map((item) => (
        <div key={item.label} className={cn("min-w-0", item.wide && columns === 2 && "sm:col-span-2")}>
          <dt className="text-xs text-stone-500">{item.label}</dt>
          <dd className="mt-0.5 break-words text-[13px] font-medium text-stone-900">{item.value}</dd>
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
 * One boxed group inside a drawer: a white panel with its title row on top, so each part
 * of a record (guest, trip, payments, notes) reads as its own block on the drawer's
 * tinted body. `flush` drops the body padding for lists that run edge to edge.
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
    <section aria-label={ariaLabel} className={cn("overflow-hidden rounded-xl border border-stone-200 bg-white", className)}>
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-stone-100 px-4 py-2">
        <h3 className="text-[13px] font-semibold text-stone-900">{title}</h3>
        {action}
      </div>
      <div className={flush ? undefined : "px-4 py-3.5"}>{children}</div>
    </section>
  );
}
