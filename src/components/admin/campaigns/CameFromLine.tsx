import type { CameFrom } from "@/lib/attribution";
import { sourceLabel } from "@/lib/campaign-sources";
import { formatDate } from "@/lib/admin/ui/format";

const name = (t: { source: string; campaign: string | null }) => [sourceLabel(t.source), t.campaign].filter(Boolean).join(" · ");

/** One line for a drawer: what brought this guest, and how they first found us when that differs. */
export function CameFromLine({ from }: { from: CameFrom | null | undefined }) {
  if (!from) return <span className="text-stone-500">Not known</span>;
  const last = name(from);
  const first = name(from.first);
  return (
    <span className="grid gap-0.5">
      <span>{last}</span>
      <span className="text-xs text-stone-500">
        {first === last ? `First visit ${formatDate(from.first.at)}` : `First found us through ${first}, ${formatDate(from.first.at)}`}
      </span>
    </span>
  );
}
