import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/admin/ui/cn";

export type Figure = {
  label: string;
  value: ReactNode;
  /** One short line of context under the value, in plain words. */
  hint?: ReactNode;
  /** When set, the figure links to the list behind it. */
  href?: string;
};

/**
 * A row of related numbers in one panel, separated by hairlines rather than
 * boxed one by one, so the numbers read as one summary instead of a wall of tiles.
 */
export function Figures({ items, label, className }: { items: Figure[]; label: string; className?: string }) {
  return (
    <dl
      aria-label={label}
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 lg:grid-cols-4",
        className
      )}
    >
      {items.map((f) => (
        <FigureCell key={f.label} figure={f} />
      ))}
    </dl>
  );
}

function FigureCell({ figure }: { figure: Figure }) {
  const body = (
    <>
      <dt className="text-xs font-medium text-stone-600">{figure.label}</dt>
      <dd className="oxd-num mt-1 text-xl font-semibold tracking-tight text-stone-900">{figure.value}</dd>
      {figure.hint && <dd className="mt-0.5 truncate text-xs text-stone-500">{figure.hint}</dd>}
    </>
  );
  const base = "block min-w-0 bg-white px-4 py-3.5 sm:px-5";
  if (figure.href) {
    return (
      <div className="min-w-0 bg-white">
        <Link href={figure.href} className={cn(base, "transition-colors hover:bg-stone-50 focus-visible:relative")}>
          {body}
        </Link>
      </div>
    );
  }
  return <div className={base}>{body}</div>;
}
