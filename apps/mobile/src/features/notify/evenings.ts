/** "Tomorrow starts at 7 am", each evening of a trip. Worked out and kept on the phone, so it comes with no signal. */
import { pick } from "@/lib/push/rules";
import { tomorrowsPlan } from "@/lib/push/words";
import { clock12, hoursAhead } from "@/lib/trip-stage";
import type { CatalogueTrip, Departure } from "~/lib/trips";
import type { Later } from "./phone";

const DAY = 86_400_000;
/** Eight in the evening, where the trip is. Before the quiet hours, and in time to set an alarm. */
const EVENING = 20;
/** Trips further away than this may still change. */
const AHEAD_DAYS = 14;

export interface Going {
  number: string;
  trip: Pick<CatalogueTrip, "destination" | "itinerary">;
  departure: Pick<Departure, "start">;
}

/** The first day has its own notice from us, the day before leaving. */
export function evenings(going: Going[], now = new Date()): Later[] {
  return going
    .flatMap(({ number, trip, departure }) => {
      const start = Date.parse(`${departure.start}T00:00:00Z`) - hoursAhead(trip.destination) * 3_600_000;
      if (start - now.getTime() > AHEAD_DAYS * DAY) return [];
      return trip.itinerary.flatMap((d) => {
        const first = d.rows[0];
        const at = new Date(start + (d.day - 2) * DAY + EVENING * 3_600_000);
        if (d.day < 2 || !first || at <= now) return [];
        const id = `evening-${number}-${d.day}`;
        return [{ id, at, ...pick(tomorrowsPlan({ day: d.day, time: clock12(first.time), first: first.title }), id), path: `/booked/${number}` }];
      });
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}
