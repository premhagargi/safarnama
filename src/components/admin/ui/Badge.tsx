import type { ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { getStatusMeta, type SemanticTone } from "@/lib/admin/status";

export type BadgeTone = "neutral" | "green" | "amber" | "red" | "blue" | "accent";

const TONES: Record<BadgeTone, { chip: string; dot: string }> = {
  neutral: { chip: "bg-stone-100 text-stone-700 ring-stone-200", dot: "bg-stone-400" },
  green: { chip: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  amber: { chip: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  red: { chip: "bg-red-50 text-red-800 ring-red-200", dot: "bg-red-500" },
  blue: { chip: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  accent: { chip: "bg-rose-50 text-brand-crimson-deep ring-rose-200", dot: "bg-brand-crimson" },
};

const SEMANTIC_TO_BADGE: Record<SemanticTone, BadgeTone> = {
  green: "green",
  amber: "amber",
  red: "red",
  blue: "blue",
  gray: "neutral",
};

export function Badge({
  tone = "neutral",
  dot = false,
  title,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-5 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-xs font-medium ring-1 ring-inset",
        t.chip,
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Badge for any booking/ticket/refund/inquiry status or priority. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = getStatusMeta(status);
  return (
    <Badge tone={SEMANTIC_TO_BADGE[meta.tone]} dot>
      {label ?? meta.label}
    </Badge>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded border border-stone-200 bg-stone-50 px-1 font-sans text-[11px] font-medium text-stone-500",
        className
      )}
    >
      {children}
    </kbd>
  );
}
