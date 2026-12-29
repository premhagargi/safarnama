import Link from "next/link";
import { cn } from "@/lib/admin/ui/cn";
import { formatCount } from "@/lib/admin/ui/format";

type Segment = { label: string; value: number; color: string; href: string };

/** Stacked bar of bookings by stage, with a legend that doubles as links. */
export function PipelineBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return (
    <div className="space-y-3">
      <div
        className="flex h-2 w-full overflow-hidden rounded-full bg-stone-100"
        role="img"
        aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(", ")}
      >
        {total > 0 &&
          segments.map((s) =>
            s.value > 0 ? (
              <div key={s.label} className={cn("h-full", s.color)} style={{ width: `${(s.value / total) * 100}%` }} />
            ) : null
          )}
      </div>
      {/* Only the stages that hold bookings: a row of zeros says nothing. */}
      <ul className="-mx-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <li key={s.label}>
              <Link
                href={s.href}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] transition-colors hover:bg-stone-50 active:bg-stone-100"
              >
                <span className="flex min-w-0 items-center gap-2 text-stone-600">
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", s.color)} aria-hidden="true" />
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="oxd-num font-semibold text-stone-900">{formatCount(s.value)}</span>
              </Link>
            </li>
          ))}
      </ul>
    </div>
  );
}
