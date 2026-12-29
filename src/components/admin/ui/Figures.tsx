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
  /** Colour the value when it needs attention. */
  tone?: "attention" | "critical";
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
      <dt className="truncate text-xs font-medium text-stone-500">{figure.label}</dt>
      <dd
        className={cn(
          "oxd-num mt-0.5 truncate text-lg font-semibold tracking-tight sm:mt-1 sm:text-xl",
          figure.tone === "critical" ? "text-red-700" : figure.tone === "attention" ? "text-amber-800" : "text-stone-900"
        )}
      >
        {figure.value}
      </dd>
      {figure.hint && <dd className="mt-0.5 hidden truncate text-xs text-stone-500 sm:block">{figure.hint}</dd>}
    </>
  );
  const base = "block min-w-0 bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5";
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
