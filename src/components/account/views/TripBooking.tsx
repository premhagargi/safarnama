"use client";

import { CancelBooking } from "../CancelBooking";
import { DocumentsLink } from "@/components/documents/DocumentsLink";
import Link from "next/link";
import type { ReactNode } from "react";
import { Scene } from "@/components/art/Scene";
import { HouseIcon as Icon } from "@/components/ui/house-icons/HouseIcon";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { tripPath } from "@/data/queries";
import type { OriginCity } from "@/data/types";
import { dateRangeTitle, rupees, year } from "@/lib/format";
import { bookingStatus, tripFor, useBookings } from "../data";
import { Badge, copy, EmptyState, formatDate, LoadError, Loading, SectionTitle } from "../ui";
import { OFFLINE_METHOD_LABELS, type OfflineMethod } from "@/lib/offline-payment-labels";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { PAYMENTS_ENABLED, isReservation } from "@/lib/payments-mode";

/** "offline_cash" reads as "Cash, paid to our team"; gateway methods ("upi", "card") read as themselves. */
function methodLabel(m: string): string {
  if (m.startsWith("offline_")) {
    const label = OFFLINE_METHOD_LABELS[m.slice(8) as OfflineMethod];
    return label ? `${label}, paid to our team` : "Paid to our team";
  }
  if (m === "demo") return "Online payment (demo)";
  return m === "upi" ? "UPI" : m.charAt(0).toUpperCase() + m.slice(1);
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm font-semibold">{children}</dd>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-paper-line pt-6">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}

/** Shown only when this booking still takes passports or ID. */
function TripDocuments({ bookingNumber }: { bookingNumber: string }) {
  const { data } = useQuery({
    queryKey: ["trip-documents", bookingNumber],
    queryFn: () => api<{ needed: { url: string; sent: number; fromGuest: number; travellers: number; passport: boolean; visa: boolean } | null }>(`/api/documents/mine?booking=${encodeURIComponent(bookingNumber)}`),
    retry: 1,
  });
  const n = data?.needed;
  if (!n) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper-100 p-4 print:hidden">
      <p className="text-sm font-semibold">
        {n.sent >= n.travellers
          ? `Everyone's ${n.visa ? "passport and visa are" : n.passport ? "passport is" : "documents are"} ready.`
          : n.fromGuest >= n.travellers
            ? n.visa
              ? "All sent. We're working on the visa."
              : "All sent. We're checking them."
            : `${n.visa ? "Passports and visas" : n.passport ? "Passports" : "Travel documents"}: ${n.fromGuest} of ${n.travellers} sent.`}
      </p>
      <DocumentsLink href={n.url} className="btn btn-ghost-paper" label={n.fromGuest >= n.travellers ? "View" : n.visa ? "Continue" : n.passport ? "Add passports" : "Add documents"} />
    </div>
  );
}

export function TripBooking({ bookingNumber }: { bookingNumber: string }) {
  const { data: bookings, isPending, isError, refetch } = useBookings();

  if (isPending) return <Loading />;
  if (isError) return <LoadError onRetry={() => void refetch()} />;

  const booking = bookings.find((b) => b.bookingNumber === bookingNumber);
  if (!booking) {
    return (
      <EmptyState icon="document" title="Booking not found" text="This booking is not on your account.">
        <Link href="/account/trips/" className="btn btn-crimson">See your trips</Link>
      </EmptyState>
    );
  }

  const { trip, departure, origin } = tripFor(booking);
  const status = bookingStatus(booking);
  const payment = booking.payments[0];
  // Money came in at some point, so there is something to bill.
  const paid = booking.payments.some((p) => ["CAPTURED", "REFUNDED", "PARTIAL_REFUND"].includes(p.status));
  // The balance is due 21 days before departure (the checkout's own words).
  const balanceDue = departure
    ? new Date(new Date(departure.start).getTime() - 21 * 86_400_000).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : null;
  const travellers = booking.manifest.length ? booking.manifest : [{ fullName: booking.leadName, isLead: true }];

  return (
    <article className="grid max-w-2xl gap-6">
      {trip ? (
        <div data-move={`photo:${booking.bookingNumber}`} className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-paper-100 print:hidden">
          <Scene
            destination={getDestination(trip.destination)}
            decorative
            priority
            sizes="(min-width: 1024px) 672px, 100vw"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      ) : null}

      <header className="grid justify-items-start gap-2">
        <Badge tone={status.tone}>{status.label}</Badge>
        <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] font-medium leading-tight">
          {trip?.name ?? booking.package?.name ?? "Your trip"}
        </h1>
        {departure ? (
          <p className="text-ink-muted">
            {dateRangeTitle(departure.start, departure.end)} {year(departure.start)}
            {trip && trip.transit !== null && origin ? ` · from ${originName(origin as OriginCity)}` : ""}
          </p>
        ) : null}
      </header>

      <div className="flex flex-wrap gap-3 print:hidden">
        {!PAYMENTS_ENABLED && isReservation(booking) ? (
          <PayNow bookingNumber={booking.bookingNumber} amount={booking.totalAmount} />
        ) : null}
        {trip ? <Link href={tripPath(trip)} className="btn btn-crimson">View itinerary</Link> : null}
        <Link href={`/support?booking=${encodeURIComponent(booking.bookingNumber)}&from=trip`} className="btn btn-ghost-paper">
          Get help
        </Link>
        {["PENDING", "PAYMENT_INITIATED", "CONFIRMED"].includes(booking.status) ? (
          <CancelBooking bookingNumber={booking.bookingNumber} />
        ) : null}
        {paid ? (
          <Link href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/invoice/`} className="btn btn-ghost-paper">
            <Icon name="invoice" size={18} />
            Invoice
          </Link>
        ) : null}
      </div>

      <Block title="Booking">
        <dl className="divide-y divide-paper-line">
          <Line label="Reference">
            <button type="button" onClick={() => copy(booking.bookingNumber, "Reference")} className="inline-flex cursor-pointer items-center gap-2 font-mono">
              {booking.bookingNumber}
              <Icon name="copy" size={16} className="print:hidden" />
            </button>
          </Line>
          <Line label="Booked on">{formatDate(booking.createdAt)}</Line>
          <Line label="Room">{booking.roomPreference === "single" ? "Single room" : "Twin share"}</Line>
          <Line label="Contact">
            {booking.leadPhone}
            <br />
            {booking.leadEmail}
          </Line>
          {booking.emergencyContact ? (
            <Line label="Emergency contact">
              {[booking.emergencyContact.name, booking.emergencyContact.relation].filter(Boolean).join(", ") || "On file"}
              <br />
              {booking.emergencyContact.phone}
            </Line>
          ) : null}
        </dl>
      </Block>

      <Block title={`Travellers (${booking.travellers})`}>
        <TripDocuments bookingNumber={booking.bookingNumber} />
        <ul className="divide-y divide-paper-line">
          {travellers.map((p, i) => (
            <li key={i} className="py-3">
              <p className="font-semibold">
                {p.fullName || "Guest"}
                {p.isLead ? <span className="ml-2 text-xs text-crimson">Lead</span> : null}
              </p>
              <p className="text-sm text-ink-muted">
                {[p.age ? `${p.age} years` : null, p.gender, p.dietary || booking.dietary].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Payment">
        <dl className="divide-y divide-paper-line">
          <Line label="Total, taxes included">
            <span className="font-price text-base">{rupees(booking.totalAmount)}</span>
          </Line>
          {booking.paidAmount > 0 ? (
            <Line label={booking.paidAmount < booking.totalAmount && booking.refundedAmount === 0 ? "Paid so far" : "Paid"}>
              <span className="font-price">{rupees(booking.paidAmount)}</span>
            </Line>
          ) : null}
          {booking.paidAmount > 0 &&
          booking.paidAmount < booking.totalAmount &&
          booking.refundedAmount === 0 &&
          ["CONFIRMED", "PENDING", "PAYMENT_INITIATED"].includes(booking.status) ? (
            <Line label={balanceDue ? `Balance, due by ${balanceDue}` : "Balance due"}>
              <span className="font-price">{rupees(booking.totalAmount - booking.paidAmount)}</span>
            </Line>
          ) : null}
          {payment?.paymentMethod ? <Line label="Method">{methodLabel(payment.paymentMethod)}</Line> : null}
          {payment?.gatewayPaymentId ? <Line label="Payment reference">{payment.gatewayPaymentId}</Line> : null}
          {booking.gstin ? (
            <Line label="GST invoice">
              {booking.companyName}
              <br />
              {booking.gstin}
            </Line>
          ) : null}
          {booking.refundedAmount > 0 ? (
            <Line label="Refunded">
              <span className="font-price">{rupees(booking.refundedAmount)}</span>
              {booking.latestRefund?.status === "PROCESSED" && booking.latestRefund.arn ? (
                <span className="block text-xs">Bank reference {booking.latestRefund.arn}</span>
              ) : null}
            </Line>
          ) : null}
          {booking.pendingRefundAmount > 0 ? (
            <Line label="Refund on its way">
              <span className="font-price">{rupees(booking.pendingRefundAmount)}</span>
            </Line>
          ) : null}
        </dl>
      </Block>
    </article>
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
    onError: (e) => toast.error("Payment didn't finish", { description: e instanceof ApiError ? e.message : "Please try again." }),
  });
  return (
    <button
      type="button"
      onClick={() => pay.mutate()}
      disabled={pay.isPending}
      aria-busy={pay.isPending}
      className="btn btn-crimson min-w-[10rem] justify-center"
    >
      {pay.isPending ? "Processing payment…" : `Pay ${rupees(amount)}`}
    </button>
  );
}
