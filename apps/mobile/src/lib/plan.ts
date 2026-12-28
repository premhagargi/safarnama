/** A day of a trip as blocks on a clock, for the "How full the days are" picture. */
import type { ItineraryDay, ItineraryRow } from "@/data/types";

export type BlockKind = "group" | "yours" | "meal" | "travel";

export interface Block {
  kind: BlockKind;
  /** Hours from midnight. */
  from: number;
  to: number;
}

const KIND: Record<ItineraryRow["kind"], BlockKind> = { experience: "group", free: "yours", meal: "meal", logistics: "travel" };
/** How long a row takes when the plan doesn't say. */
const USUAL: Record<BlockKind, number> = { group: 2, yours: 2, meal: 1, travel: 1 };

const hour = (hhmm: string) => Number(hhmm.slice(0, 2)) + Number(hhmm.slice(3, 5)) / 60;

/** "4h", "1.5h" or "45m" in hours, or null. */
export function hoursOf(duration: string | undefined): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*(h|m)/.exec(duration ?? "");
  return m ? (m[2] === "h" ? Number(m[1]) : Number(m[1]) / 60) : null;
}

/** Rows never run past the next one, and the day ends at midnight. */
export function blocksOf(day: ItineraryDay): Block[] {
  return day.rows.flatMap((row, i) => {
    const from = hour(row.time);
    if (!Number.isFinite(from)) return [];
    const kind = KIND[row.kind];
    const after = day.rows[i + 1];
    const next = after ? hour(after.time) : 24;
    const to = Math.min(from + (hoursOf(row.duration) ?? USUAL[kind]), next > from ? next : 24, 24);
    return [{ kind, from, to: Math.max(to, from + 0.5) }];
  });
}

/** "17:25" as people say it: "5:25 pm". */
export function clock(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  const m = hhmm.slice(3, 5);
  if (!Number.isFinite(h)) return hhmm;
  if (h === 12 && m === "00") return "noon";
  return `${h % 12 || 12}${m === "00" ? "" : `:${m}`} ${h < 12 ? "am" : "pm"}`;
}

/** "Day 02 · 19:30", as the trips are written, in the words the app uses for days and times. */
export function whenText(raw: string): string {
  const [day = "", time] = raw.split(" · ");
  return [day.replace(/^Day 0?/, "Day "), time && /^\d{1,2}:\d{2}$/.test(time) ? clock(time) : time].filter(Boolean).join(", ");
}
