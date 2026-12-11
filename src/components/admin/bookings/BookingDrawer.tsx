"use client";

import React from "react";
import { CrmSlideOver } from "@/components/admin/crm/CrmSlideOver";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import { Icon } from "@/components/ui/Icon";
import { rupees } from "@/lib/format";
import type { BookingItem } from "./types";

interface BookingDrawerProps {
  booking: BookingItem | null;
  onClose: () => void;
  onOpenRefund: (booking: BookingItem) => void;
  onOpenCancel: (booking: BookingItem) => void;
}

export function BookingDrawer({
  booking,
  onClose,
  onOpenRefund,
  onOpenCancel,
}: BookingDrawerProps) {
  const canModify =
    booking && booking.status !== "CANCELLED" && booking.status !== "REFUNDED";

  return (
    <CrmSlideOver
      isOpen={Boolean(booking)}
      onClose={onClose}
      title={booking?.bookingNumber || "Reservation"}
      subtitle={
        booking?.circuitSlug
          ? `Circuit: ${booking.circuitSlug.replace(/-/g, " ")}`
          : undefined
      }
      badge={booking?.status ? <StatusBadge status={booking.status} /> : undefined}
      footer={
        canModify && booking ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenRefund(booking)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition shadow-2xs cursor-pointer"
            >
              <Icon name="undo" size={14} strokeWidth={2} />
              <span>Issue Refund / Reversal</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCancel(booking)}
              className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              Cancel &amp; Restore Seats
            </button>
          </div>
        ) : undefined
      }
    >
      {booking && (
        <div className="space-y-6 text-xs text-slate-700">
          {/* Financial Summary */}
          <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50 p-4">
            <span className="text-xs font-medium text-slate-500 block mb-1">
              Transaction total
            </span>
            <p className="text-2xl font-bold text-slate-900">
              {rupees(booking.totalAmountInr)}
            </p>
            {booking.discountInr > 0 && (
              <p className="text-xs text-emerald-700 mt-1">
                Applied discount: {rupees(booking.discountInr)}
              </p>
            )}
          </div>

          {/* Guest Details */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-slate-500">
              Guest information
            </h4>
            <div className="grid grid-cols-2 gap-4 rounded-[var(--radius-modal)] border border-slate-200 p-4">
              <div>
                <span className="text-[0.6875rem] text-slate-400 block">Lead guest</span>
                <p className="font-semibold text-slate-900 text-sm mt-0.5">{booking.guestName}</p>
              </div>
              <div>
                <span className="text-[0.6875rem] text-slate-400 block">Seat allocation</span>
                <p className="font-semibold text-slate-900 text-sm mt-0.5">
                  {booking.pax} {booking.pax === 1 ? "seat" : "seats"}
                </p>
              </div>
              <div>
                <span className="text-[0.6875rem] text-slate-400 block">Phone</span>
                <p className="font-semibold text-slate-900 mt-0.5">{booking.guestPhone}</p>
              </div>
              <div>
                <span className="text-[0.6875rem] text-slate-400 block">Email</span>
                <p className="font-medium text-slate-900 mt-0.5 truncate">{booking.guestEmail}</p>
              </div>
            </div>
          </div>

          {/* Reconciliation Reference IDs */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-slate-500">
              Payment &amp; ledger reconciliation
            </h4>
            <div className="rounded-[var(--radius-modal)] border border-slate-200 bg-slate-50/50 p-4 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Booking reference</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-slate-900">
                  {booking.bookingNumber}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Razorpay Order ID</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-slate-900">
                  {booking.orderId || "—"}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Payment ID</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-slate-900">
                  {booking.paymentId || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Attributed scout</span>
                <span className="font-semibold text-brand-crimson">
                  {booking.scout ? (
                    <>
                      {booking.scout.name}{" "}
                      <span className="font-[family-name:var(--font-mono)]">
                        ({booking.scout.code})
                      </span>
                    </>
                  ) : (
                    "Direct Organic"
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </CrmSlideOver>
  );
}
