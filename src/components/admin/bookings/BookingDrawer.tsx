"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { api } from "@/lib/client-api";
import { ADMIN_BOOKING_TRANSITIONS, isAwaitingPayment } from "@/lib/booking-status";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { formatDate, formatDateTime, formatDuration, formatInr, pluralize, whatsappHref } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge, Badge } from "@/components/admin/ui/Badge";
import { DetailList, DrawerSection } from "@/components/admin/ui/DetailList";
import { Callout } from "@/components/admin/ui/Callout";
import { Field, Textarea } from "@/components/admin/ui/Field";
import { ErrorState } from "@/components/admin/ui/EmptyState";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";
import { CameFromLine } from "@/components/admin/campaigns/CameFromLine";
import { BookingReviewSection } from "@/components/admin/reviews/BookingReviewSection";
import { BookingDocumentsSection } from "@/components/admin/documents/BookingDocumentsSection";
import { WhatsAppActivity } from "@/components/admin/whatsapp/WhatsAppActivity";
import { transitionLabel, type StatusChange } from "./StatusChangeModal";
import type { BookingDetail, RefundTarget } from "./types";
import { useFeedbackFlash } from "@/lib/admin/ui/use-done-flash";
import { LoadingArea } from "@/components/admin/ui/Spinner";

const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const REFUNDABLE_PAYMENT = new Set(["CAPTURED", "PARTIAL_REFUND"]);
// Bookings whose money is already settled: refunded, with the bank, or cancelled.
// A cancelled booking whose refund failed has its own "Send the refund again".
const MONEY_SETTLED = new Set(["REFUNDED", "REFUND_PENDING", "CANCELLED", "EXPIRED"]);

type BookingDrawerProps = {
  bookingNumber: string | null;
  onClose: () => void;
  onRequestStatus: (change: StatusChange) => void;
  onRequestRefund: (target: RefundTarget) => void;
};

const refundTarget = (b: BookingDetail): RefundTarget => ({
  bookingNumber: b.bookingNumber,
  status: b.status,
  travellers: b.travellers,
  guestName: b.leadName,
});

export function BookingDrawer({ bookingNumber, onClose, onRequestStatus, onRequestRefund }: BookingDrawerProps) {
  const detail = useQuery({
    queryKey: crmKeys.bookingDetail(bookingNumber ?? ""),
    queryFn: () => api<{ booking: BookingDetail }>(`/api/admin/bookings/${encodeURIComponent(bookingNumber ?? "")}`),
    enabled: Boolean(bookingNumber),
    select: (res) => res.booking,
  });
  const booking = detail.data;

  // "Completed" only once the trip is over (the server refuses it earlier too).
  const tripOver = !booking?.package.departure || booking.package.departure.end <= todayIST();
  const transitions = booking
    ? ADMIN_BOOKING_TRANSITIONS[booking.status].filter((t) => t !== "COMPLETED" || tripOver)
    : [];
  const hasPaidMoney = Boolean(booking?.payments.some((p) => REFUNDABLE_PAYMENT.has(p.status)));
  // A cancellation that kept a fee leaves the payment part-refunded, but the
  // booking is finished, so there's nothing left to refund from here.
  const canRefund = hasPaidMoney && !MONEY_SETTLED.has(booking!.status);
  const toChange = (to: StatusChange["to"]): StatusChange | null =>
    booking
      ? {
          bookingNumber: booking.bookingNumber,
          guestName: booking.leadName,
          travellers: booking.travellers,
          from: booking.status,
          to,
          // Confirming by hand with nothing captured: the money gets recorded first.
          needsPayment: to === "CONFIRMED" && !hasPaidMoney,
          amountDue: booking.totalAmount,
        }
      : null;

  return (
    <Drawer
      open={Boolean(bookingNumber)}
      onClose={onClose}
      size="lg"
      title={<span className="oxd-num">{bookingNumber}</span>}
      badge={booking && <StatusBadge status={booking.status} />}
      subtitle={booking ? booking.package.name : undefined}
      footer={
        booking && (
          <>
            {transitions.includes("CANCELLED") &&
              (canRefund ? (
                // The guest paid: cancelling always decides their money in the same step.
                <Button variant="danger-soft" onClick={() => onRequestRefund({ ...refundTarget(booking), mode: "cancel" })}>
                  Cancel and refund
                </Button>
              ) : (
                <Button variant="danger-soft" onClick={() => onRequestStatus(toChange("CANCELLED")!)}>
                  Cancel booking
                </Button>
              ))}
            {booking.refundOwed ? (
              <Button
                variant="primary"
                icon="refunds"
                onClick={() =>
                  onRequestRefund({
                    ...refundTarget(booking),
                    mode: "resend",
                    resend: {
                      refundNumber: booking.refundOwed!.refundNumber,
                      amount: booking.refundOwed!.refundAmount,
                      speed: booking.refundOwed!.speed,
                      reason: booking.refundOwed!.reason,
                    },
                  })
                }
              >
                Send the refund again
              </Button>
            ) : (
              canRefund && (
                <Button variant={transitions.includes("CANCELLED") ? "secondary" : "primary"} icon="refunds" onClick={() => onRequestRefund(refundTarget(booking))}>
                  {transitions.includes("CANCELLED") ? "Refund part" : "Issue refund"}
                </Button>
              )
            )}
          </>
        )
      }
    >
      {detail.isLoading ? (
        <LoadingArea label="Loading booking" className="min-h-64" />
      ) : detail.error || !booking ? (
        <ErrorState title="Couldn't load this booking" error={detail.error} onRetry={() => detail.refetch()} />
      ) : (
        <BookingBody
          booking={booking}
          onRequestStatus={(to) => onRequestStatus(toChange(to)!)}
          transitions={transitions.filter((t) => t !== "CANCELLED")}
        />
      )}
    </Drawer>
  );
}

function BookingBody({
  booking,
  transitions,
  onRequestStatus,
}: {
  booking: BookingDetail;
  transitions: readonly StatusChange["to"][];
  onRequestStatus: (to: StatusChange["to"]) => void;
}) {
  const now = useNow();
  const paid = booking.payments
    .filter((p) => REFUNDABLE_PAYMENT.has(p.status) || p.status === "REFUNDED")
    .reduce((sum, p) => sum + p.amount, 0);
  const holdLeft = booking.expiresAt && isAwaitingPayment(booking.status) ? new Date(booking.expiresAt).getTime() - now : null;

  return (
    <div className="space-y-3">
      {holdLeft !== null && (
        <Callout tone={holdLeft <= 3_600_000 ? "warning" : "info"} title="Seats are on hold awaiting payment">
          {holdLeft > 0
            ? `The hold lapses in ${formatDuration(holdLeft)}. A quick call or WhatsApp often saves the booking.`
            : `The hold lapsed ${formatDuration(holdLeft)} ago.`}
        </Callout>
      )}

      {booking.status === "REFUND_PENDING" && (
        <Callout tone="info" title="The refund is with the bank">
          {`The guest's ${pluralize(booking.travellers, "seat")} stay held until the bank pays the refund out. If the bank fails it, the trip stays cancelled, the seats go back on sale and you can send the refund again.`}
        </Callout>
      )}

      {booking.refundOwed && (
        <Callout tone="danger" title={`${formatInr(booking.refundOwed.amount)} is still owed to the guest`}>
          {`The bank failed refund ${booking.refundOwed.refundNumber}${
            booking.refundOwed.failureReason ? ` (${booking.refundOwed.failureReason})` : ""
          }. The trip stays cancelled and its seats are back on sale. Send the refund again once you've checked the payment with the guest.`}
        </Callout>
      )}

      <div className="grid grid-cols-3 divide-x divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
        {[
          { label: "Trip value", value: formatInr(booking.totalAmount) },
          { label: "Paid", value: formatInr(paid) },
          booking.refundedAmount > 0
            ? { label: "Refunded", value: formatInr(booking.refundedAmount) }
            : { label: "Travellers", value: String(booking.travellers) },
        ].map((item) => (
          <div key={item.label} className="px-4 py-3">
            <p className="text-xs text-stone-500">{item.label}</p>
            <p className="oxd-num mt-0.5 text-lg font-semibold text-stone-900">{item.value}</p>
          </div>
        ))}
      </div>

      <DrawerSection title="Lead guest" action={<CustomerLink email={booking.leadEmail} label="Customer profile" />}>
        <DetailList
          items={[
            { label: "Name", value: booking.leadName },
            {
              label: "Phone",
              value: (
                <span className="flex flex-wrap items-center gap-x-3">
                  <a href={`tel:${booking.leadPhone}`} className="oxd-num hover:underline">
                    {booking.leadPhone}
                  </a>
                  <a
                    href={whatsappHref(booking.leadPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    WhatsApp
                  </a>
                </span>
              ),
            },
            {
              label: "Email",
              value: (
                <a href={`mailto:${booking.leadEmail}`} className="hover:underline">
                  {booking.leadEmail}
                </a>
              ),
              wide: true,
            },
            {
              label: "Emergency contact",
              value:
                booking.emergencyContact?.name && booking.emergencyContact.phone ? (
                  <span className="flex flex-wrap items-center gap-x-3">
                    <span>
                      {booking.emergencyContact.name}
                      {booking.emergencyContact.relation ? <span className="text-stone-500">, {booking.emergencyContact.relation}</span> : null}
                    </span>
                    <a href={`tel:${booking.emergencyContact.phone}`} className="oxd-num hover:underline">
                      {booking.emergencyContact.phone}
                    </a>
                  </span>
                ) : (
                  <span className="text-stone-500">Not given at booking. Ask the guest before the trip.</span>
                ),
              wide: true,
            },
          ]}
        />
      </DrawerSection>

      <DrawerSection title="Status">
        {transitions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {transitions.map((to) => (
              <Button key={to} size="sm" onClick={() => onRequestStatus(to)}>
                {transitionLabel(to)}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-stone-600">
            {booking.status === "CONFIRMED" && booking.package.departure
              ? `You can mark the trip completed once it ends on ${formatDate(booking.package.departure.end)}.`
              : "No manual status changes from here. Refund statuses are set by the refund flow."}
          </p>
        )}
      </DrawerSection>

      <DrawerSection title="Trip">
        <DetailList
          items={[
            { label: "Package", value: booking.package.name },
            { label: "Destination", value: <span className="capitalize">{booking.package.destination}</span> },
            { label: "Duration", value: `${booking.package.durationDays}D / ${booking.package.durationNights}N` },
            {
              label: "Seats left on package",
              value: `${booking.package.seatsAvailable} of ${booking.package.seatsTotal}`,
            },
            { label: "Booked", value: formatDateTime(booking.createdAt) },
            {
              label: booking.cancelledAt ? "Cancelled" : "Confirmed",
              value: booking.cancelledAt
                ? formatDate(booking.cancelledAt)
                : booking.confirmedAt
                  ? formatDate(booking.confirmedAt)
                  : "—",
            },
            { label: "Came from", value: <CameFromLine from={booking.cameFrom} />, wide: true },
            ...(booking.referralCode ? [{ label: "Scout referral", value: booking.referralCode }] : []),
          ]}
        />
      </DrawerSection>

      <BookingDocumentsSection bookingNumber={booking.bookingNumber} />

      <BookingReviewSection bookingNumber={booking.bookingNumber} />

      <DrawerSection title="Payments" flush={booking.payments.length > 0}>
        {booking.payments.length === 0 ? (
          <p className="text-[13px] text-stone-500">No payment attempts yet.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {booking.payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 text-xs text-stone-500">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-stone-900">
                    <span className="oxd-num">{formatInr(p.amount)}</span>
                    <StatusBadge status={p.status} />
                    {p.offline ? (
                      <Badge>{p.offline.method}</Badge>
                    ) : (
                      p.paymentMethod && <Badge>{p.paymentMethod.toUpperCase()}</Badge>
                    )}
                  </p>
                  <p className="mt-0.5 truncate">
                    {p.offline
                      ? `Recorded by hand${p.offline.receivedOn ? `, received ${formatDate(p.offline.receivedOn)}` : ""}`
                      : formatDateTime(p.createdAt)}
                    {p.gatewayPaymentId && <> · {p.gatewayPaymentId}</>}
                    {p.offline?.reference && <> · <span className="oxd-num">{p.offline.reference}</span></>}
                  </p>
                  {p.failureReason && <p className="mt-0.5 text-red-700">{p.failureReason}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DrawerSection>

      <WhatsAppActivity bookingNumber={booking.bookingNumber} />

      <StaffNotes bookingNumber={booking.bookingNumber} initial={booking.adminNotes ?? ""} />

    </div>
  );
}

function StaffNotes({ bookingNumber, initial }: { bookingNumber: string; initial: string }) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState(initial);
  const flash = useFeedbackFlash();
  const save = useMutation({
    mutationFn: () =>
      api(`/api/admin/bookings/${encodeURIComponent(bookingNumber)}`, { method: "PATCH", body: { adminNotes: notes } }),
    onSuccess: async () => {
      toast.success(notes.trim() ? `Team note saved on ${bookingNumber}` : `Team note cleared on ${bookingNumber}`);
      await queryClient.invalidateQueries({ queryKey: crmKeys.bookingDetail(bookingNumber) });
      flash.succeed();
    },
    onError: (err) => {
      flash.fail();
      toastError("Couldn't save the team note", err, { state: "Your text is still in the box.", retry: () => save.mutate() });
    },
  });

  return (
    <DrawerSection title="Team notes">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!save.isPending) save.mutate();
        }}
        className="space-y-2"
      >
        <Field label="Notes for the team" hint="Dietary needs, special requests, call outcomes. Not shown to the guest.">
          {(control) => (
            <Textarea {...control} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          )}
        </Field>
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={save.isPending} done={flash.done} failed={flash.failed} disabled={notes === initial && !flash.done}>
            Save note
          </Button>
        </div>
      </form>
    </DrawerSection>
  );
}
