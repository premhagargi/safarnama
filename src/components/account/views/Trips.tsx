"use client";

import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import { dateRangeTitle, year } from "@/lib/format";
import { bookingGroup, bookingStatus, tripFor, useBookings, type BookingGroup } from "../data";
import type { CustomerBooking } from "../types";
import { Badge, EmptyState, LoadError, Loading, PageTitle, SectionTitle } from "../ui";

const GROUPS: { id: BookingGroup; title: string }[] = [
  { id: "upcoming", title: "Upcoming" },
  { id: "past", title: "Past trips" },
  { id: "cancelled", title: "Cancelled" },
];

function BookingCard({ booking }: { booking: CustomerBooking }) {
  const { trip, departure } = tripFor(booking);
  const status = bookingStatus(booking);

  return (
    <Link
      href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/`}
      className="flex h-full gap-4 rounded-3xl border border-paper-line bg-paper-0 p-3 transition-shadow hover:shadow-md"
    >
      <span data-move={`photo:${booking.bookingNumber}`} className="relative block h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-paper-100">
        {trip ? (
          <Scene destination={getDestination(trip.destination)} decorative sizes="96px" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
      </span>
      <span className="grid min-w-0 flex-1 content-center justify-items-start gap-1">
        <span className="line-clamp-2 font-semibold leading-snug">{trip?.name ?? booking.package?.name ?? "Your trip"}</span>
        <span className="text-sm text-ink-muted">
          {departure
            ? `${dateRangeTitle(departure.start, departure.end)} ${year(departure.start)}`
            : booking.bookingNumber}
        </span>
        <Badge tone={status.tone}>{status.label}</Badge>
      </span>
    </Link>
  );
}

export function Trips() {
  const { data: bookings, isPending, isError, refetch } = useBookings();

  return (
    <>
      <PageTitle title="Trips" />
      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : bookings.length === 0 ? (
        <EmptyState icon="ticket" art="empty_suitcase" title="No trips booked yet" text="When you book a trip, its dates, travellers and receipt appear here.">
          <Link href="/tours/" className="btn btn-crimson">Browse tours</Link>
          <Link href="/vacations/" className="btn btn-ghost-paper">Browse vacations</Link>
        </EmptyState>
      ) : (
        <div className="grid gap-8">
          {GROUPS.map((group) => {
            const items = bookings.filter((b) => bookingGroup(b) === group.id);
            return items.length ? (
              <section key={group.id}>
                <SectionTitle>{group.title}</SectionTitle>
                <ul className="grid gap-3 xl:grid-cols-2">
                  {items.map((b) => (
                    <li key={b.id}>
                      <BookingCard booking={b} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null;
          })}
        </div>
      )}
    </>
  );
}
