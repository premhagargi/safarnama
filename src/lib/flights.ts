/**
 * Flights on trips abroad are not included: guests book the group's flight themselves and are
 * met at the airport. One place says so, so every page words it the same.
 * (The open question of whether some trips should include flights is the owner's.)
 */
import type { Trip } from "@/data/types";

export function flightsExcluded(trip: Pick<Trip, "excluded">): boolean {
  return trip.excluded.some((e) => /international flights/i.test(e));
}

/** The short line beside a price. */
export function priceNote(trip: Pick<Trip, "excluded">, short = false): string {
  if (short) return flightsExcluded(trip) ? "per person · flights not included" : "per person, twin share";
  return flightsExcluded(trip) ? "per person, twin share, incl. GST · flights not included" : "per person, twin share, incl. GST";
}
