/** The guest's own bookings, and what each one needs to say right now. Kept on the phone, so a booked trip opens with no signal. */
import { useQuery } from "@tanstack/react-query";
import type { Trip } from "@/data/types";
import { tripView, type StageBooking, type TripDocs, type TripView } from "@/lib/trip-stage";
import type { Papers } from "../documents/data";
import { api } from "~/lib/api";
import { useGuest } from "~/lib/session";
import { todayInIndia, type CatalogueTrip } from "~/lib/trips";

export interface Booking extends Omit<StageBooking, "names"> {
  bookingNumber: string;
  leadName: string;
  leadEmail: string;
  cancelledAt: string | null;
  package: { slug: string; name: string } | null;
  manifest: { fullName?: string }[];
  roomPreference: string;
  latestRefund: { refundNumber: string; amount: number; status: string; arn: string | null; processedAt: string | null } | null;
  /** Paid in shares by the group: each friend by link, then the lead pays what's left. */
  split?: { shares: number; unpaid: number; leadPaid: boolean } | null;
}

export function useBookings() {
  const guest = useGuest();
  return useQuery({
    queryKey: ["mine", "bookings"],
    queryFn: ({ signal }) => api<{ bookings: Booking[] }>("/api/user/bookings", { signal }).then((r) => r.bookings),
    enabled: Boolean(guest),
    staleTime: 30_000,
    meta: { keep: true },
  });
}

/** What still has to be sent, by traveller. Null when this trip needs nothing. */
export function useDocs(booking: Booking | undefined) {
  const on = booking?.status === "CONFIRMED";
  return useQuery({
    queryKey: ["mine", "docs", booking?.bookingNumber],
    queryFn: ({ signal }) => api<{ needed: (TripDocs & Papers) | null }>(`/api/documents/mine?booking=${encodeURIComponent(booking?.bookingNumber ?? "")}`, { signal }).then((r) => r.needed),
    enabled: on,
    staleTime: 30_000,
    meta: { keep: true },
  });
}

export function placeOf(booking: Booking, trips: CatalogueTrip[] | undefined) {
  const [slug = "", departureId = "", origin = ""] = booking.package?.slug.split("--") ?? [];
  const trip = trips?.find((t) => t.slug === slug);
  return { trip, departure: trip?.departures.find((d) => d.id === departureId), origin };
}

export const namesOf = (b: Booking) => (b.manifest.length > 0 ? b.manifest.map((m) => m.fullName ?? "") : [b.leadName]);

export function viewOf(booking: Booking, trips: CatalogueTrip[] | undefined, docs: TripDocs | null | undefined, now = new Date()): TripView {
  const { trip, departure, origin } = placeOf(booking, trips);
  return tripView({
    booking: { ...booking, names: namesOf(booking) },
    // The catalogue leaves out search texts and draft notes, which this never reads.
    trip: trip as Trip | undefined,
    departure,
    origin,
    docs: docs ?? null,
    fallbackName: booking.package?.name.split(" · ")[0],
    now,
  });
}

/** "In 15 days", for a list, from the eyebrow the stage already worked out. */
export function whenWords(view: TripView, place: string): string {
  if (view.stage === "closed") return view.title.startsWith("These seats") ? "Not paid in time" : "Cancelled";
  if (view.stage === "pay") return "Pay to confirm";
  if (view.stage === "done") return "Done";
  if (view.stage === "travel") return view.eyebrow;
  const rest = view.eyebrow.replace(place, "").trim();
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : "Confirmed";
}

const OVER = new Set(["closed", "done"]);
export const isOver = (view: TripView) => OVER.has(view.stage);

export interface Listed {
  booking: Booking;
  view: TripView;
  /** The day it sets off, when we still know it. */
  start: string;
}

/**
 * The guest's trips by the day they set off, and nothing else: what's ahead
 * soonest first, then what's behind latest first. A cancelled trip keeps its
 * place by date and says so on its row. Empty groups are left out.
 */
export function grouped(all: Listed[], today = todayInIndia()): { title: string; list: Listed[] }[] {
  const ahead = (b: Listed) => (b.view.stage === "closed" ? b.start >= today : !isOver(b.view));
  // A trip whose day we no longer know goes last.
  const soonest = (a: Listed, b: Listed) => (a.start || "9999").localeCompare(b.start || "9999");
  return [
    { title: "Upcoming", list: all.filter(ahead).sort(soonest) },
    { title: "Past trips", list: all.filter((b) => !ahead(b)).sort((a, b) => b.start.localeCompare(a.start)) },
  ].filter((g) => g.list.length > 0);
}
