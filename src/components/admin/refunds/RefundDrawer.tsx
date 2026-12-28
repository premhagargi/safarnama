"use client";

import Link from "next/link";
import { displayReasonLabel } from "@/lib/admin/status";
import { formatDateTime, formatInr, pluralize } from "@/lib/admin/ui/format";
import { bookingHref } from "@/lib/admin/ui/record-links";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button } from "@/components/admin/ui/Button";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { DetailList, DrawerSection } from "@/components/admin/ui/DetailList";
import { Callout } from "@/components/admin/ui/Callout";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { CustomerLink } from "@/components/admin/customers/CustomerLink";
import type { RefundRecord } from "./types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

/** Refund detail. Rows come from the list, so the drawer needs no fetch of its own. */
export function RefundDrawer({
  refundNumber,
  refund,
  loading,
  syncing,
  syncDone = false,
  syncFailed = false,
  onSync,
  onClose,
}: {
  refundNumber: string | null;
  refund: RefundRecord | undefined;
  loading: boolean;
  syncing: boolean;
  syncDone?: boolean;
  syncFailed?: boolean;
  onSync: (refund: RefundRecord) => void;
  onClose: () => void;
}) {
  return (
    <Drawer
      open={Boolean(refundNumber)}
      onClose={onClose}
      title={<span className="oxd-num">{refundNumber}</span>}
      badge={refund && <StatusBadge status={refund.status} />}
      subtitle={refund ? `${refund.leadName} · ${refund.packageName}` : undefined}
      footer={
        refund &&
        refund.gatewayRefundId &&
        !refund.gatewayRefundId.startsWith("rfnd_demo_") && (
          <Button icon="refresh" loading={syncing} done={syncDone} failed={syncFailed} onClick={() => onSync(refund)}>
            Refresh from gateway
          </Button>
        )
      }
    >
      {loading ? (
        <LoadingArea label="Loading refund" className="min-h-64" />
      ) : !refund ? (
        <EmptyState icon="refunds" title="Refund not in this view" description="Clear the filters or search for the refund number." />
      ) : (
        <div className="space-y-3">
          {refund.status === "FAILED" && (
            <Callout tone="danger" title="The gateway rejected this refund">
              {refund.seatsRestored > 0
                ? "No money moved, so the guest is still owed it. The trip stays cancelled and its seats are back on sale. Open the booking to send the refund again."
                : "No money moved. Check the payment in the gateway dashboard, then issue a new refund from the booking."}
            </Callout>
          )}
          {refund.status === "PENDING" && (
            <Callout tone="info" title="With the bank">
              {refund.speed === "optimum"
                ? "Instant refunds usually land within minutes."
                : "Standard refunds take 5–7 working days."}{" "}
              Refresh to pull the latest status and bank reference.
            </Callout>
          )}

          <div className="grid grid-cols-3 divide-x divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
            {[
              { label: "Refunded", value: formatInr(refund.amount) },
              { label: "Original payment", value: formatInr(refund.originalPaymentAmount) },
              { label: "Fee retained", value: formatInr(refund.deductionAmount) },
            ].map((item) => (
              <div key={item.label} className="px-4 py-3">
                <p className="text-xs text-stone-500">{item.label}</p>
                <p className="oxd-num mt-0.5 text-lg font-semibold text-stone-900">{item.value}</p>
              </div>
            ))}
          </div>

          {refund.gatewayRefundId?.startsWith("rfnd_demo_") ? (
            <DrawerSection title="Bank reference">
              <p className="text-sm text-stone-600">Recorded in demo mode. No money moved, so there&rsquo;s no bank reference to share.</p>
            </DrawerSection>
          ) : (
          <DrawerSection title="Bank reference">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-stone-500">
                  {refund.speed === "offline" ? "Reference for the payment you sent back" : "ARN — share with the guest so their bank can trace it"}
                </p>
                <p className="oxd-num mt-0.5 truncate text-[15px] font-semibold text-stone-900">{refund.arn ?? "Not assigned yet"}</p>
              </div>
              {refund.arn && <CopyButton value={refund.arn} what="ARN" />}
            </div>
          </DrawerSection>
          )}

          <DrawerSection title="Details" action={<CustomerLink email={refund.leadEmail} label="Customer profile" />}>
            <DetailList
              items={[
                {
                  label: "Booking",
                  value: (
                    <Link href={bookingHref(refund.bookingNumber)} className="oxd-num font-medium text-stone-900 hover:underline">
                      {refund.bookingNumber}
                    </Link>
                  ),
                },
                { label: "Trip", value: `${refund.packageName} · ${refund.destination}` },
                { label: "Reason", value: refund.customReason || displayReasonLabel(refund.reason) },
                {
                  label: "Speed",
                  value: refund.speed === "offline" ? "Paid back by hand" : refund.speed === "optimum" ? "Instant" : "Standard (5–7 days)",
                },
                {
                  label: "Seats returned",
                  value: refund.seatsRestored > 0 ? pluralize(refund.seatsRestored, "seat") : "None",
                },
                { label: "Issued", value: formatDateTime(refund.createdAt) },
                { label: "Processed", value: refund.processedAt ? formatDateTime(refund.processedAt) : "—" },
                { label: "Gateway refund id", value: <span className="oxd-num">{refund.gatewayRefundId ?? "—"}</span> },
                { label: "Payment id", value: <span className="oxd-num">{refund.gatewayPaymentId ?? "—"}</span> },
                ...(refund.policyApplied ? [{ label: "Policy applied", value: refund.policyApplied, wide: true }] : []),
                ...(refund.adminNotes ? [{ label: "Team notes", value: refund.adminNotes, wide: true }] : []),
              ]}
            />
          </DrawerSection>
        </div>
      )}
    </Drawer>
  );
}
