/**
 * What a booking costs. The booking page and the server both call this, so the
 * total a guest sees is the total they are charged.
 */
import { allTrips } from "@/data/queries";

export type RoomPreference = "twin" | "single";

export const asRoomPreference = (v: unknown): RoomPreference => (v === "single" ? "single" : "twin");

export function bookingTotal({
  pricePerPerson,
  travellers,
  room,
  singleSupplement,
}: {
  pricePerPerson: number;
  travellers: number;
  room: RoomPreference;
  /** Extra per person for a room of their own. */
  singleSupplement: number;
}): { fare: number; supplement: number; total: number } {
  const fare = pricePerPerson * travellers;
  const supplement = room === "single" ? singleSupplement * travellers : 0;
  return { fare, supplement, total: fare + supplement };
}

/** Private-room supplement per person for a package slug (`trip--departure--city`), or null when it isn't in the catalogue. */
export function singleSupplementFor(packageSlug: string): number | null {
  const [tripSlug, depId, city] = packageSlug.split("--");
  const origin = allTrips()
    .find((t) => t.slug === tripSlug)
    ?.departures.find((d) => d.id === depId)
    ?.origins.find((o) => o.city === city);
  return origin ? origin.singleSupplement : null;
}
