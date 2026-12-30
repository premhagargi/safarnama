"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DocumentsLink } from "@/components/documents/DocumentsLink";
import { HouseIcon as Icon } from "@/components/ui/house-icons/HouseIcon";
import { destinationName } from "@/data/destinations";
import { emergencyFor } from "@/data/emergency";
import { photosFor, photosForHighlights } from "@/data/media";
import { originName } from "@/data/origins";
import { tripPath } from "@/data/queries";
import type { OriginCity } from "@/data/types";
import { api } from "@/lib/client-api";
import { toastError } from "@/lib/error-toast";
import { Spinner } from "@/components/ui/Spinner";
import { rupees } from "@/lib/format";
import { dateSpan } from "@/lib/leave";
import { OFFLINE_METHOD_LABELS, type OfflineMethod } from "@/lib/offline-payment-labels";
import { PAYMENTS_ENABLED, isReservation } from "@/lib/payments-mode";
import { supportPhone } from "@/lib/site";
import { tripView, type TripDocs } from "@/lib/trip-stage";
import { CancelBooking } from "../CancelBooking";
import { tripFor, useBookings } from "../data";
import { DayPlan, TripDays } from "../trip/TripDays";
import { TripHero } from "../trip/TripHero";
import { TripSteps } from "../trip/TripSteps";
import { OfferSplit, PayMyShare, SplitPanel } from "../trip/SplitPanel";
import type { CustomerBooking } from "../types";
import { copy, EmptyState, formatDate, LoadError } from "../ui";

/** "offline_cash" reads as "Cash, paid to our team"; gateway methods ("upi", "card") read as themselves. */
function methodLabel(m: string): string {
  if (m.startsWith("offline_")) {
    const label = OFFLINE_METHOD_LABELS[m.slice(8) as OfflineMethod];
    return label ? `${label}, paid to our team` : "Paid to our team";
  }
  if (m === "demo") return "Online payment (demo)";
  return m === "upi" ? "UPI" : m.charAt(0).toUpperCase() + m.slice(1);
}

const DOC_KEY = "trip-documents";

/** null when the booking needs none; undefined until we know. A failed look-up is treated as none, never as an error on the page. */
function useTripDocs(bookingNumber: string, on: boolean) {
  const { data, isPending, isError } = useQuery({
    queryKey: [DOC_KEY, bookingNumber],
    queryFn: () => api<{ needed: TripDocs | null }>(`/api/documents/mine?booking=${encodeURIComponent(bookingNumber)}`),
    enabled: on,
    retry: 1,
  });
  if (!on || isError) return null;
  return isPending ? undefined : (data?.needed ?? null);
}

/** The time, refreshed each half minute, so "in 20 minutes" stays true while the page is open. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}

const pill = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors";
const primary = `${pill} bg-crimson text-white hover:bg-crimson-deep`;

export function TripBooking({ bookingNumber }: { bookingNumber: string }) {
  const { data: bookings, isPending, isError, error, isFetching, refetch } = useBookings();
  const booking = bookings?.find((b) => b.bookingNumber === bookingNumber);

  if (isPending) return <TripSkeleton />;
  if (isError) return <LoadError what="this booking" error={error} retrying={isFetching} onRetry={() => void refetch()} />;
  if (!booking) {
    return (
      <EmptyState icon="document" title="Booking not found" text="This booking is not on your account.">
        <Link href="/account/trips/" className="btn btn-crimson">See your trips</Link>
      </EmptyState>
    );
  }
  return <BookedTrip booking={booking} />;
}

function BookedTrip({ booking }: { booking: CustomerBooking }) {
  const now = useNow();
  const { trip, departure, origin } = tripFor(booking);
  const docs = useTripDocs(booking.bookingNumber, booking.status === "CONFIRMED");
  // Wait for the documents before choosing a headline, so it never says "all set" and then changes its mind.
  if (docs === undefined) return <TripSkeleton />;

  const travellers = booking.manifest.length ? booking.manifest : [{ fullName: booking.leadName, isLead: true }];
  const view = tripView({
    booking: { ...booking, names: travellers.map((t) => t.fullName) },
    trip,
    departure,
    origin,
    docs,
    fallbackName: booking.package?.name,
    now,
  });

  const payment = booking.payments[0];
  // Money came in at some point, so there is something to bill.
  const paid = booking.payments.some((p) => ["CAPTURED", "REFUNDED", "PARTIAL_REFUND"].includes(p.status));
  const balance =
    booking.paidAmount > 0 && booking.paidAmount < booking.totalAmount && booking.refundedAmount === 0 && ["CONFIRMED", "PENDING", "PAYMENT_INITIATED"].includes(booking.status)
      ? booking.totalAmount - booking.paidAmount
      : 0;
  const help = `/support?booking=${encodeURIComponent(booking.bookingNumber)}&from=trip`;
  const canPay = !PAYMENTS_ENABLED && isReservation(booking);
  const today = view.day && trip ? trip.itinerary.find((d) => d.day === view.day) : undefined;
  const phone = supportPhone();
  // On the road, show what the headline is about: the next thing on the plan if we have a photo of it, else today's.
  const upNext = today && view.next !== null ? today.rows[view.next] : undefined;
  const photo =
    trip && today
      ? photosForHighlights([{ name: upNext?.title ?? today.title, line: upNext?.line ?? "" }], photosFor(trip.destination, destinationName(trip.destination)))?.[0]
      : null;
  const onTheWay = view.stage === "travel" || view.stage === "eve";
  // From two weeks out until the trip ends, the numbers to call sit near the top.
  const daysToGo = departure ? Math.round((Date.parse(`${departure.start}T00:00:00+05:30`) - now.getTime()) / 86_400_000) : null;
  const showEmergency = booking.status === "CONFIRMED" && trip && departure && (onTheWay || view.stage === "act" || view.stage === "set") && daysToGo !== null && daysToGo <= 14 && Date.parse(`${departure.end}T23:59:59+05:30`) >= now.getTime();

  return (
    <article className="booking-pages grid gap-9 lg:gap-12">
      <TripHero view={view} moveId={booking.bookingNumber} place={trip?.destination ?? null} photo={photo} refund={booking.refundedAmount > 0 || booking.pendingRefundAmount > 0}>
        {view.stage === "act" && docs ? (
          <DocumentsLink href={docs.url} className={primary} label={docs.passport ? "Add documents" : "Add ID"} />
        ) : view.stage === "pay" && canPay ? (
          booking.split ? (
            booking.split.leadPaid ? null : <PayMyShare bookingNumber={booking.bookingNumber} className={primary} />
          ) : (
            <PayNow bookingNumber={booking.bookingNumber} amount={booking.totalAmount} />
          )
        ) : onTheWay || view.stage === "pay" ? (
          <a href={`tel:${phone.e164}`} className={view.tone === "night" ? `${pill} bg-ivory text-ink hover:bg-white` : primary}>
            <Icon name="phone" size={18} />
            Call us
          </a>
        ) : view.stage === "closed" || view.stage === "done" ? (
          <Link href={trip ? tripPath(trip) : "/tours/"} className={primary}>
            {view.stage === "done" ? "See the trip again" : "See other dates"}
          </Link>
        ) : null}
      </TripHero>

      {/* On paper the page is a record, so it opens with the trip's name and dates. */}
      <header className="hidden print:block">
        <p className="text-2xl font-bold">{trip?.name ?? booking.package?.name ?? "Your trip"}</p>
        {departure ? <p>{dateSpan(departure.start, departure.end)} {departure.start.slice(0, 4)}</p> : null}
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:gap-12">
        <div className="grid min-w-0 content-start gap-10 lg:gap-12">
          {today ? (
            <section aria-labelledby="today-h">
              <h2 id="today-h" className="h-block">Today, day {today.day}</h2>
              <DayPlan rows={today.rows} past={view.now === null ? 0 : view.now} />
            </section>
          ) : null}
          {booking.split && !["CANCELLED", "EXPIRED", "REFUNDED"].includes(booking.status) ? <SplitPanel bookingNumber={booking.bookingNumber} /> : null}
          {showEmergency && trip ? <InAnEmergency destination={trip.destination} host={booking.host ?? null} /> : null}
          {view.steps.length > 0 ? (
            <section aria-labelledby="steps-h">
              <h2 id="steps-h" className="h-block">Where things stand</h2>
              <TripSteps steps={view.steps} />
            </section>
          ) : null}
          {trip && departure && view.stage !== "closed" ? (
            <section aria-labelledby="plan-h" className="print:hidden">
              <h2 id="plan-h" className="h-block">Day by day</h2>
              <TripDays days={trip.itinerary} start={departure.start} today={null} />
              <Link href={tripPath(trip)} className="mt-3 inline-flex min-h-11 items-center text-base font-semibold text-crimson underline-offset-4 hover:underline">
                Photos, stay and meals
              </Link>
            </section>
          ) : null}
        </div>

        <section aria-labelledby="booking-h" className="min-w-0">
          <h2 id="booking-h" className="h-block">Your booking</h2>
          <dl className="grid gap-4 text-[0.9375rem]">
            <Fact label="Booking number">
              <button type="button" onClick={() => copy(booking.bookingNumber, "Booking number")} className="-my-1 inline-flex min-h-9 cursor-pointer items-center gap-2 text-left">
                {booking.bookingNumber}
                <Icon name="copy" size={16} className="flex-none text-ink-muted print:hidden" />
              </button>
            </Fact>
            {departure ? (
              <Fact label="Dates">
                {dateSpan(departure.start, departure.end)} {departure.start.slice(0, 4)}
                {trip && trip.transit !== null && origin ? <Sub>From {originName(origin as OriginCity)}</Sub> : null}
              </Fact>
            ) : null}
            <Fact label={booking.travellers === 1 ? "Traveller" : `Travellers, ${booking.travellers}`}>
              {travellers.map((p, i) => (
                <span key={i} className="block [&+&]:mt-1.5">
                  {p.fullName || "Guest"}
                  {traits(p, booking) ? <Sub>{traits(p, booking)}</Sub> : null}
                </span>
              ))}
            </Fact>
            <Fact label="Room">{booking.roomPreference === "single" ? "Single room" : "Twin share"}</Fact>
            <Fact label="Total, taxes included">
              <span className="tnum">{rupees(booking.totalAmount)}</span>
              {booking.paidAmount > 0 ? <Sub>{rupees(booking.paidAmount)} paid{payment?.paymentMethod ? `, ${methodLabel(payment.paymentMethod)}` : ""}</Sub> : null}
              {balance > 0 ? (
                <Sub>{booking.split ? `${rupees(balance)} still to pay by your group` : `${rupees(balance)} to pay${departure ? `, due 21 days before you leave` : ""}`}</Sub>
              ) : null}
              {booking.refundedAmount > 0 ? <Sub>{rupees(booking.refundedAmount)} refunded</Sub> : null}
              {booking.latestRefund?.status === "PROCESSED" && booking.latestRefund.arn ? <Sub>Bank reference {booking.latestRefund.arn}</Sub> : null}
              {booking.pendingRefundAmount > 0 ? <Sub>{rupees(booking.pendingRefundAmount)} refund on its way</Sub> : null}
            </Fact>
            {payment?.gatewayPaymentId ? <Fact label="Payment reference">{payment.gatewayPaymentId}</Fact> : null}
            <Fact label="We write to">
              {booking.leadEmail}
              <Sub>{booking.leadPhone}</Sub>
            </Fact>
            {booking.emergencyContact ? (
              <Fact label="Emergency contact">
                {[booking.emergencyContact.name, booking.emergencyContact.relation].filter(Boolean).join(", ") || "On file"}
                <Sub>{booking.emergencyContact.phone}</Sub>
              </Fact>
            ) : null}
            {booking.status !== "CANCELLED" && booking.status !== "EXPIRED" ? <PhotoChoice bookingNumber={booking.bookingNumber} allowed={booking.photoConsent === true} /> : null}
            {booking.gstin ? (
              <Fact label="GST invoice">
                {booking.companyName}
                <Sub>{booking.gstin}</Sub>
              </Fact>
            ) : null}
            <Fact label="Booked on">{formatDate(booking.createdAt)}</Fact>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2.5 lg:grid print:hidden">
            {paid ? (
              <Link href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/invoice/`} className="btn btn-ghost-paper">
                <Icon name="invoice" size={18} />
                Invoice
              </Link>
            ) : null}
            {view.stage === "pay" && canPay && !booking.split && booking.canSplit ? <OfferSplit bookingNumber={booking.bookingNumber} /> : null}
            <Link href={help} className="btn btn-ghost-paper">Get help</Link>
            {["PENDING", "PAYMENT_INITIATED", "CONFIRMED"].includes(booking.status) && !["travel", "done"].includes(view.stage) ? (
              <CancelBooking bookingNumber={booking.bookingNumber} />
            ) : null}
          </div>
        </section>
      </div>
    </article>
  );
}

function traits(p: CustomerBooking["manifest"][number], booking: CustomerBooking): string {
  return [p.age ? `${p.age} years` : null, p.dietary || booking.dietary].filter(Boolean).join(", ");
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words font-semibold leading-snug text-ink">{children}</dd>
    </div>
  );
}

const Sub = ({ children }: { children: ReactNode }) => <span className="block text-sm font-normal leading-snug text-ink-muted">{children}</span>;

/** The numbers to call on the trip: the host, us, and the local emergency line. */
function InAnEmergency({ destination, host }: { destination: string; host: { name: string; phone: string | null } | null }) {
  const local = emergencyFor(destination);
  const us = supportPhone();
  const row = "flex min-h-12 items-center justify-between gap-4 border-b border-paper-line/70 py-2.5 last:border-b-0";
  const call = "inline-flex min-h-10 flex-none items-center gap-2 rounded-full bg-paper-100 px-4 text-[0.9375rem] font-semibold text-ink hover:bg-paper-line tnum";
  return (
    <section aria-labelledby="sos-h">
      <h2 id="sos-h" className="h-block">In an emergency</h2>
      <ul className="grid">
        {host?.phone ? (
          <li className={row}>
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{host.name}, your host</span>
              <span className="block text-sm text-ink-muted">With the group the whole trip</span>
            </span>
            <a className={call} href={`tel:${host.phone.replace(/[^\d+]/g, "")}`}>
              <Icon name="phone" size={16} />
              {host.phone}
            </a>
          </li>
        ) : null}
        <li className={row}>
          <span className="min-w-0">
            <span className="block font-semibold text-ink">One X Destiny</span>
            <span className="block text-sm text-ink-muted">If you can&rsquo;t reach the host</span>
          </span>
          <a className={call} href={`tel:${us.e164}`}>
            <Icon name="phone" size={16} />
            {us.display}
          </a>
        </li>
        {local.lines.map((l) => (
          <li key={l.number} className={row}>
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{l.label}</span>
              <span className="block text-sm text-ink-muted">In {local.country}</span>
            </span>
            <a className={call} href={`tel:${l.number}`}>
              <Icon name="phone" size={16} />
              {l.number}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[0.9375rem] text-ink-muted">
        If someone is hurt or in danger, call the local number first, then the host.
        {local.abroad ? " Keep your passport and insurance policy number on your phone." : ""}
      </p>
    </section>
  );
}

/** The lead guest's answer on trip photos, changeable any time. */
function PhotoChoice({ bookingNumber, allowed }: { bookingNumber: string; allowed: boolean }) {
  const qc = useQueryClient();
  const change = useMutation({
    mutationFn: (next: boolean) => api(`/api/user/bookings/${encodeURIComponent(bookingNumber)}/photos`, { method: "PATCH", body: { allowed: next } }),
    onSuccess: async (_d, next) => {
      await qc.invalidateQueries({ queryKey: ["customer", "bookings"] });
      toast.success(next ? "You can appear in our trip photos" : "We'll keep you out of our posts");
    },
    onError: (e) => toastError("Couldn't save that", e, { fallback: "Nothing changed. Try again." }),
  });
  return (
    <Fact label="Trip photos">
      {allowed ? "You can appear in our posts" : "Kept out of our posts"}
      <button
        type="button"
        onClick={() => change.mutate(!allowed)}
        disabled={change.isPending}
        aria-busy={change.isPending}
        className="mt-1 inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold text-crimson underline-offset-4 hover:underline disabled:cursor-wait disabled:opacity-70 print:hidden"
      >
        {change.isPending ? <Spinner size={14} /> : null}
        {allowed ? "Keep me out" : "Let me appear"}
      </button>
    </Fact>
  );
}

/** Holds the page's shape while the booking loads. */
function TripSkeleton() {
  const bar = "rounded-full bg-paper-100";
  return (
    <div role="status" aria-label="Loading your trip" className="grid animate-pulse gap-9 motion-reduce:animate-none">
      <div className="oxd-block -mx-4 -mt-6 h-[27rem] bg-paper-100 lg:mx-0 lg:mt-0 lg:h-[340px]" />
      <div className="grid max-w-md gap-5">
        <span className={`h-6 w-48 ${bar}`} />
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-5 ${bar}`} style={{ width: `${90 - i * 12}%` }} />
        ))}
      </div>
    </div>
  );
}

/** Demo checkout for a booking that was saved without payment. Pays in full; no money moves. */
function PayNow({ bookingNumber, amount }: { bookingNumber: string; amount: number }) {
  const qc = useQueryClient();
  const pay = useMutation({
    mutationFn: () => api("/api/payments/demo", { body: { bookingNumber, paymentChoice: "full" } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["customer", "bookings"] });
      toast.success("Payment received, booking confirmed", { description: `Booking ${bookingNumber}` });
    },
    onError: (e) => toastError("Payment didn't finish", e, { fallback: "Nothing was charged. Try again." }),
  });
  return (
    <button
      type="button"
      onClick={() => pay.mutate()}
      disabled={pay.isPending}
      aria-busy={pay.isPending}
      className={`${primary} min-w-[10rem] disabled:cursor-wait disabled:opacity-70`}
    >
      {pay.isPending ? <Spinner size={16} className="text-white" /> : null}
      {pay.isPending ? "Paying" : `Pay ${rupees(amount)}`}
    </button>
  );
}
