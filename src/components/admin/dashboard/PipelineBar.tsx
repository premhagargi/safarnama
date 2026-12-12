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
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {segments.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className="block rounded-lg px-2 py-1.5 transition-colors hover:bg-stone-50">
              <span className="flex items-center gap-1.5 text-xs text-stone-500">
                <span className={cn("h-2 w-2 rounded-full", s.color)} aria-hidden="true" />
                {s.label}
              </span>
              <span className="oxd-num mt-0.5 block text-lg font-semibold text-stone-900">{formatCount(s.value)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
