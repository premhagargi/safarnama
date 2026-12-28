import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/admin/ui/cn";
import { Icon, type AdminIconName } from "./Icon";


export type StatTone = "neutral" | "good" | "attention" | "critical";

const TONE_VALUE: Record<StatTone, string> = {
  neutral: "text-stone-900",
  good: "text-stone-900",
  attention: "text-amber-800",
  critical: "text-red-700",
};

type StatProps = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: AdminIconName;
  tone?: StatTone;
  /** When set, the tile is a link to the view that acts on this number. */
  href?: string;
  /** Text for the link affordance, e.g. "Open queue". */
  actionLabel?: string;
};

/** A single metric tile. Values use tabular numerals so rows of tiles line up. */
export function Stat({ label, value, hint, tone = "neutral", href, actionLabel }: StatProps) {
  const body = (
    <>
      <p className="truncate text-xs font-medium text-stone-500">{label}</p>
      <p className={cn("oxd-num mt-1 text-xl font-semibold tracking-tight sm:text-2xl", TONE_VALUE[tone])}>{value}</p>
      {(hint || href) && (
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-stone-500">
          <span className="min-w-0 truncate">{hint}</span>
          {href && (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-stone-600 group-hover:text-brand-crimson-deep">
              {actionLabel ?? "View"}
              <Icon name="chevronRight" size={12} />
            </span>
          )}
        </div>
      )}
    </>
  );

  const shell =
    "group relative block min-w-0 rounded-xl border border-stone-200 bg-white px-3.5 py-3 shadow-[0_1px_2px_rgb(28_25_23/0.04)] sm:px-4 sm:py-3.5";

  if (href) {
    return (
      <Link href={href} className={cn(shell, "transition-colors hover:border-stone-300 hover:bg-stone-50/60")}>
        {body}
      </Link>
    );
  }
  return <div className={shell}>{body}</div>;
}
