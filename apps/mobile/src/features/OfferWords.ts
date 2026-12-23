import { dateSpan } from "@/lib/leave";
import { leaveText, splitName, type CatalogueTrip, type OpenDate } from "~/lib/trips";

/** The lines a trip carries from screen to screen. Written once, so they read the same wherever they land. */
export function offerWords(trip: CatalogueTrip, date: OpenDate | undefined) {
  const { place, tagline } = splitName(trip.name);
  return {
    place,
    tagline,
    dates: date ? dateSpan(date.departure.start, date.departure.end) : "No open dates",
    leave: date ? leaveText(date.leave) : "",
    /** Said after the leave where there is room: the holiday that saves a day. */
    over: date?.holiday && date.leave > 0 ? `, over ${date.holiday}` : "",
  };
}
