"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { api } from "@/lib/client-api";
import { formatDate, formatInr, pluralize } from "@/lib/admin/ui/format";
import { bookingHref, refundHref } from "@/lib/admin/ui/record-links";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge } from "@/components/admin/ui/Badge";
import type { TicketBooking, TicketRefund } from "./types";
import type { RefundSyncResult } from "@/components/admin/refunds/types";
import { getStatusMeta } from "@/lib/admin/status";
import { useFeedbackFlash } from "@/lib/admin/ui/use-done-flash";

/** ARN summary a concierge can paste into a reply. */
export function refundReplyText(customerName: string, refund: TicketRefund): string {
  const speed = refund.speed === "optimum" ? "instant (IMPS/UPI)" : "standard bank transfer, usually 5–7 working days";
  return [
    `Hi ${customerName},`,
    "",
    `Your refund of ${formatInr(refund.amount)} has been issued.`,
    `• Refund number: ${refund.refundNumber}`,
    `• Transfer: ${speed}`,
    `• Bank reference (ARN): ${refund.arn ?? "being generated — we'll share it as soon as the bank assigns it"}`,
    "",
    "If it hasn't reached your account within that window, share the ARN with your bank and they can trace it.",
  ].join("\n");
}

/** The ticket's linked booking with its refunds: sync gateway status, paste ARN into the reply. */
export function TicketBookingPanel({
  booking,
  onRefundSynced,
  onInsertRefund,
}: {
  booking: TicketBooking;
  onRefundSynced: () => Promise<void>;
  onInsertRefund: (refund: TicketRefund) => void;
}) {
  const flash = useFeedbackFlash();
  const sync = useMutation({
    mutationFn: (refund: TicketRefund) =>
      api<RefundSyncResult>(`/api/admin/refunds/${encodeURIComponent(refund.id)}/sync`, { method: "POST" }),
    onSuccess: async (res, refund) => {
      toast.success(`${refund.refundNumber}: ${getStatusMeta(res.status).label.toLowerCase()}`, {
        description: res.arn ? `Bank reference ${res.arn}` : "The bank hasn't assigned a reference yet.",
      });
      await onRefundSynced();
      flash.succeed();
    },
    onError: (err) => {
      flash.fail();
      toastError("Couldn't refresh the refund from the gateway", err, { state: "The refund itself is unchanged." });
    },
  });

  const shortRef = (ref: string) => ref.replace(/^OXD-[A-Z]{2}-\d{4}-/, "#");

  return (
    <div>
      <Link
        href={bookingHref(booking.bookingNumber)}
        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-stone-50 active:bg-stone-100 sm:px-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-[14px] font-medium text-stone-900">{booking.packageName.split(" · ")[0]}</p>
            <span className="oxd-num shrink-0 text-[14px] font-medium text-stone-900">{formatInr(booking.totalAmount)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-[13px] text-stone-500">
              <span className="oxd-num">{shortRef(booking.bookingNumber)}</span> · {pluralize(booking.travellers, "traveller")} · booked{" "}
              {formatDate(booking.createdAt)}
            </p>
            <StatusBadge status={booking.status} />
          </div>
        </div>
      </Link>
      {booking.refunds.length > 0 && (
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {booking.refunds.map((rf) => {
            // A failed refund paid nothing, so there is nothing to tell the guest from it.
            const canQuote = rf.status !== "FAILED";
            return (
              <li key={rf.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <Link href={refundHref(rf.refundNumber)} className="min-w-0 flex-1 hover:underline">
                  <p className="flex items-center gap-2 text-[13px] text-stone-900">
                    <span className="text-stone-500">Refund</span>
                    <span className="oxd-num font-medium">{formatInr(rf.amount)}</span>
                    <StatusBadge status={rf.status} />
                  </p>
                  <p className="mt-0.5 truncate text-xs text-stone-500">
                    <span className="oxd-num">{shortRef(rf.refundNumber)}</span> · {rf.speed === "optimum" ? "Instant" : "Standard"}
                    {rf.arn ? (
                      <>
                        {" "}
                        · ARN <span className="oxd-num">{rf.arn}</span>
                      </>
                    ) : null}
                  </p>
                </Link>
                <div className="flex shrink-0 gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="refresh"
                    loading={sync.isPending && sync.variables?.id === rf.id}
                    disabled={sync.isPending && sync.variables?.id !== rf.id}
                    done={flash.done && sync.variables?.id === rf.id}
                    failed={flash.failed && sync.variables?.id === rf.id}
                    onClick={() => sync.mutate(rf)}
                    aria-label={`Check ${rf.refundNumber} with the gateway`}
                    title="Check with the gateway"
                  />
                  {canQuote && (
                    <Button size="sm" variant="secondary" icon="cornerDownLeft" onClick={() => onInsertRefund(rf)}>
                      Add to reply
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
