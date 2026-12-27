"use client";

import { useState } from "react";
import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import { dateRangeTitle, year } from "@/lib/format";
import { bookingGroup, bookingStatus, tripFor, useBookings, type BookingGroup } from "../data";
import type { CustomerBooking } from "../types";
import { Badge, EmptyState, LoadError, Loading, PageTitle, SectionTitle } from "../ui";

type Group = BookingGroup | "recent";

// A trip cancelled in the last two weeks is news, so it sits above everything else.
const RECENT_DAYS = 14;

const GROUPS: { id: Group; title: string }[] = [
  { id: "recent", title: "Recently cancelled" },
  { id: "upcoming", title: "Upcoming" },
  { id: "past", title: "Past trips" },
  { id: "cancelled", title: "Cancelled" },
];

function groupOf(b: CustomerBooking, since: string): Group {
  const group = bookingGroup(b);
  return group === "cancelled" && b.cancelledAt && b.cancelledAt >= since ? "recent" : group;
}

/** The soonest upcoming trip leads with its photo; every other booking is a row. */
function NextTrip({ booking }: { booking: CustomerBooking }) {
  const { trip, departure } = tripFor(booking);
  const status = bookingStatus(booking);

  return (
    <Link href={bookingHref(booking)} className="group grid max-w-3xl gap-4 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] sm:items-center sm:gap-7">
      <span data-move={`photo:${booking.bookingNumber}`} className="relative block aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-paper-100">
        {trip ? (
          <Scene destination={getDestination(trip.destination)} decorative priority sizes="(min-width: 640px) 440px, 92vw" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
      </span>
      <span className="grid min-w-0 justify-items-start gap-2">
        <span className="text-[1.375rem] font-bold leading-[1.15] tracking-[-0.025em] text-balance underline-offset-4 group-hover:underline sm:text-2xl">{bookingName(booking)}</span>
        <span className="text-base text-ink-soft">{departure ? `${dateRangeTitle(departure.start, departure.end)} ${year(departure.start)}` : booking.bookingNumber}</span>
        <Badge tone={status.tone}>{status.label}</Badge>
      </span>
    </Link>
  );
}

function BookingRow({ booking }: { booking: CustomerBooking }) {
  const { trip, departure } = tripFor(booking);
  const status = bookingStatus(booking);

  return (
    <Link href={bookingHref(booking)} className="group flex items-center gap-4 py-4">
      <span data-move={`photo:${booking.bookingNumber}`} className="relative block h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-paper-100">
        {trip ? (
          <Scene destination={getDestination(trip.destination)} decorative sizes="80px" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
      </span>
      <span className="grid min-w-0 flex-1 gap-x-6 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <span className="min-w-0">
          <span className="block font-semibold leading-snug underline-offset-4 group-hover:underline">{bookingName(booking)}</span>
          <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">{departure ? `${dateRangeTitle(departure.start, departure.end)} ${year(departure.start)}` : booking.bookingNumber}</span>
        </span>
        <span><Badge tone={status.tone}>{status.label}</Badge></span>
      </span>
    </Link>
  );
}

const bookingHref = (b: CustomerBooking) => `/account/trips/${encodeURIComponent(b.bookingNumber)}/`;
const bookingName = (b: CustomerBooking) => tripFor(b).trip?.name ?? b.package?.name ?? "Your trip";
const startOf = (b: CustomerBooking) => tripFor(b).departure?.start ?? "9999";
const closedAt = (b: CustomerBooking) => b.cancelledAt ?? b.createdAt;

const ORDER: Record<Group, (a: CustomerBooking, b: CustomerBooking) => number> = {
  upcoming: (a, b) => startOf(a).localeCompare(startOf(b)),
  past: (a, b) => startOf(b).localeCompare(startOf(a)),
  cancelled: (a, b) => closedAt(b).localeCompare(closedAt(a)),
  recent: (a, b) => closedAt(b).localeCompare(closedAt(a)),
};

export function Trips() {
  const { data: bookings, isPending, isError, error, isFetching, refetch } = useBookings();
  const [since] = useState(() => new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString());

  return (
    <>
      <PageTitle title="Trips" />
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="your trips" error={error} retrying={isFetching} onRetry={() => void refetch()} />
      ) : bookings.length === 0 ? (
        <EmptyState icon="ticket" art="empty_suitcase" title="No trips booked yet" text="When you book a trip, its dates, travellers and receipt appear here.">
          <Link href="/tours/" className="btn btn-crimson">Browse tours</Link>
          <Link href="/vacations/" className="btn btn-ghost-paper">Browse vacations</Link>
        </EmptyState>
      ) : (
        <div className="grid gap-12">
          {GROUPS.map((group) => {
            // Upcoming reads soonest first, past trips latest first, and cancelled
            // ones by when they were cancelled, so the one you just cancelled leads.
            const items = bookings.filter((b) => groupOf(b, since) === group.id).sort(ORDER[group.id]);
            const lead = group.id === "upcoming" ? items[0] : undefined;
            const rest = lead ? items.slice(1) : items;
            return items.length ? (
              <section key={group.id}>
                <SectionTitle>{group.title}</SectionTitle>
                {lead ? <NextTrip booking={lead} /> : null}
                {rest.length ? (
                  <ul className={`max-w-3xl divide-y divide-paper-line ${lead ? "mt-5" : "-mt-3"}`}>
                    {rest.map((b) => (
                      <li key={b.id}>
                        <BookingRow booking={b} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null;
          })}
        </div>
      )}
    </>
  );
}
