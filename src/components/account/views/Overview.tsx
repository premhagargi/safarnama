"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { dateRangeTitle, rupees, year } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { bookingGroup, bookingStatus, tripFor, useBookings, useSignOut, useTravellers, useWallet } from "../data";
import type { CustomerBooking } from "../types";
import { Badge } from "../ui";

const DAY = 24 * 60 * 60 * 1000;

/** Whole days from today to a "YYYY-MM-DD" date, in the guest's own time zone. */
function daysUntil(date: string) {
  const today = new Date(new Date().toLocaleDateString("en-CA"));
  return Math.round((new Date(date).getTime() - today.getTime()) / DAY);
}

function countdown(days: number) {
  if (days <= 0) return "On now";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

const tripCard =
  "grid overflow-hidden rounded-3xl border border-paper-line bg-paper-0 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]";

/** The page's one big moment: the next trip, its photo and how long until it starts. */
function NextTrip({ booking }: { booking: CustomerBooking }) {
  const { trip, departure } = tripFor(booking);
  const status = bookingStatus(booking);
  const name = trip?.name ?? booking.package?.name ?? "Your trip";
  const days = departure ? daysUntil(departure.start) : null;

  return (
    <Link
      href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/`}
      className={`group ${tripCard}`}
    >
      <span className="relative block aspect-[2/1] bg-paper-100 sm:aspect-auto sm:min-h-52">
        {trip ? (
          <Scene destination={getDestination(trip.destination)} decorative priority sizes="(min-width: 640px) 320px, 92vw" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
      </span>
      <span className="grid content-center justify-items-start gap-2 p-4 sm:p-6">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-crimson">{days === null ? "Your next trip" : countdown(days)}</span>
        <span className="text-xl font-bold leading-tight tracking-[-0.02em] text-balance underline-offset-4 group-hover:underline">{name}</span>
        <span className="text-[0.9375rem] text-ink-soft">
          {departure ? `${dateRangeTitle(departure.start, departure.end)} ${year(departure.start)}` : booking.bookingNumber}
          {` · ${booking.travellers} ${booking.travellers === 1 ? "traveller" : "travellers"}`}
        </span>
        <Badge tone={status.tone}>{status.label}</Badge>
      </span>
    </Link>
  );
}

/** The trip card's own shape while it loads, so nothing below jumps when it lands. */
function NextTripLoading() {
  return (
    <div aria-hidden="true" className={`${tripCard} animate-pulse`}>
      <span className="aspect-[2/1] bg-paper-100 sm:aspect-auto sm:min-h-52" />
      <span className="grid content-center gap-2 p-4 sm:p-6">
        <span className="h-4 w-20 rounded-full bg-paper-100" />
        <span className="h-[1.5625rem] w-48 max-w-full rounded-full bg-paper-100" />
        <span className="h-6 w-40 max-w-full rounded-full bg-paper-100" />
        <span className="h-6 w-20 rounded-full bg-paper-100" />
      </span>
    </div>
  );
}

/** No trip coming up: a quiet nudge to find one, the same size as the card it stands in for. */
function NoTrip({ past }: { past: number }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl border border-dashed border-paper-line bg-paper-0 p-6 sm:flex-row sm:items-center sm:justify-between">
      <span>
        <span className="block text-lg font-semibold">Nothing booked yet</span>
        <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">
          {past ? "Your past trips are in Trips. Where to next?" : "Hosted group trips leave every month, from five cities."}
        </span>
      </span>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn btn-primary-paper shrink-0">
        Find a trip
      </a>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`group-${title}`}>
      <h2 id={`group-${title}`} className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
        {title}
      </h2>
      <ul className="divide-y divide-paper-line overflow-hidden rounded-3xl border border-paper-line bg-paper-0">{children}</ul>
    </section>
  );
}

function Row({ href, icon, label, note, value }: { href: string; icon: HouseIconName; label: string; note?: string; value?: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5 transition-colors hover:bg-paper-100/60 focus-visible:bg-paper-100/60">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper-100">
          <HouseIcon name={icon} size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          {note ? <span className="block text-sm text-ink-muted">{note}</span> : null}
        </span>
        {value ? <span className="shrink-0 text-sm font-semibold text-ink-soft">{value}</span> : null}
        <HouseIcon name="chevronRight" size={18} className="shrink-0 text-ink-muted" />
      </Link>
    </li>
  );
}

const count = (n: number | undefined, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : undefined);

export function Overview() {
  const { me } = useSession();
  const { favourites } = useFavourites();
  const { data: bookings, isPending: loadingTrips } = useBookings();
  const { data: wallet } = useWallet();
  const { data: travellers } = useTravellers();
  const { signOut, signingOut } = useSignOut();

  if (!me) return null;

  const name = me.name?.trim() || me.email.split("@")[0];
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const isAdmin = me.role === "ADMIN" || me.role === "SUPER_ADMIN";

  const startOf = (b: CustomerBooking) => tripFor(b).departure?.start ?? "9999";
  const upcoming = (bookings ?? []).filter((b) => bookingGroup(b) === "upcoming").sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const past = (bookings ?? []).filter((b) => bookingGroup(b) === "past").length;
  const next = upcoming[0];

  return (
    <div className="grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-5 sm:gap-8">
      <h1 className="font-[family-name:var(--font-display)] text-[2rem] font-medium leading-tight">Account</h1>

      <Link
        href="/account/profile/"
        className="flex items-center gap-3 rounded-3xl border border-paper-line bg-paper-0 p-4 shadow-sm sm:gap-4 sm:p-5 transition-colors hover:bg-paper-100/60"
      >
        <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-night-900 text-lg font-bold text-ivory">
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{name}</span>
          <span className="block truncate text-sm text-ink-muted">{me.email}</span>
        </span>
        <span className="hidden text-sm font-semibold text-ink-soft sm:block">Edit details</span>
        <HouseIcon name="chevronRight" size={18} className="shrink-0 text-ink-muted" />
      </Link>

      {loadingTrips ? (
        <NextTripLoading />
      ) : next ? (
        <NextTrip booking={next} />
      ) : (
        <NoTrip past={past} />
      )}

      <Group title="Travel">
        <Row href="/account/trips/" icon="ticket" label="Trips" note="Your bookings" value={count(upcoming.length, "upcoming", "upcoming")} />
        <Row href="/account/saved/" icon="saved" label="Saved" note="Trips you kept for later" value={count(favourites.length, "saved", "saved")} />
        <Row href="/account/travellers/" icon="customers" label="Travellers" note="People you book for" value={count(travellers?.length, "person", "people")} />
        <Row href="/account/passports/" icon="passport" label="Passports" note="Filled in for trips abroad" />
      </Group>

      <Group title="You">
        <Row href="/account/profile/" icon="members" label="Personal information" note="Name, city and billing" />
        <Row href="/account/wallet/" icon="wallet" label="Wallet" note="Credit and vouchers" value={wallet ? rupees(wallet.creditBalance) : undefined} />
      </Group>

      <Group title="Support">
        <Row href="/account/support/" icon="support" label="Help and support" note="Your requests and our answers" />
        <Row href="/help/" icon="help" label="Help centre" note="Answers to common questions" />
        {isAdmin ? <Row href="/admin/" icon="settings" label="Admin panel" note="Staff only" /> : null}
      </Group>

      <footer className="grid gap-4 border-t border-paper-line pt-6 text-sm text-ink-muted">
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          aria-busy={signingOut}
          className="min-h-11 w-fit cursor-pointer font-semibold text-ink underline underline-offset-4 disabled:opacity-50"
        >
          {signingOut ? "Logging out…" : "Log out"}
        </button>
        <p className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/policies/cancellation/" className="underline">Cancellation policy</Link>
          <Link href="/privacy/" className="underline">Privacy</Link>
          <Link href="/terms/" className="underline">Terms</Link>
        </p>
      </footer>
    </div>
  );
}
