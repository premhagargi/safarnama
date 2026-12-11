"use client";

import React, { useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/lib/client-api";
import type { BookingItem } from "./types";

interface CancelBookingModalProps {
  booking: BookingItem | null;
  onClose: () => void;
  onCancelled: (bookingNumber: string) => Promise<void> | void;
}

export function CancelBookingModal({
  booking,
  onClose,
  onCancelled,
}: CancelBookingModalProps) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleConfirm = async () => {
    setCancelling(true);
    setError(null);
    try {
      await api(`/api/admin/bookings/${booking.bookingNumber}`, {
        method: "DELETE",
      });
      await onCancelled(booking.bookingNumber);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not cancel booking.";
      setError(msg);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
    >
      <div className="bg-white rounded-[var(--radius-modal)] shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] bg-red-50 text-red-700 border border-red-200">
              <Icon name="alertTriangle" size={18} strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Cancel booking</h3>
              <p className="text-xs text-slate-500">
                <span className="font-[family-name:var(--font-mono)] font-semibold text-slate-700">
                  {booking.bookingNumber}
                </span>{" "}
                · {booking.guestName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <Icon name="close" size={16} strokeWidth={2} />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Cancelling this reservation will release{" "}
          <strong className="text-slate-900">
            {booking.pax} {booking.pax === 1 ? "seat" : "seats"}
          </strong>{" "}
          back into circuit inventory. If a payment was captured, issue a refund separately from the refund modal.
        </p>

        {error && (
          <div className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={cancelling}
            className="rounded-[var(--radius-control)] border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Keep booking
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={cancelling}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 shadow-xs cursor-pointer"
          >
            {cancelling && <Spinner size={14} className="text-white" />}
            <span>{cancelling ? "Restoring seats…" : "Cancel & restore seats"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
