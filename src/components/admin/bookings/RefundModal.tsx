"use client";

import React, { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { StatusBadge } from "@/components/admin/crm/StatusBadge";
import type { BookingItem, RefundQuoteResponse, RefundSuccessResponse } from "./types";

interface RefundModalProps {
  booking: BookingItem | null;
  onClose: () => void;
  onRefundCompleted: (newStatus: BookingItem["status"], summary: { amount: number; refundNumber?: string }) => Promise<void> | void;
}

export function RefundModal({
  booking,
  onClose,
  onRefundCompleted,
}: RefundModalProps) {
  const [refundQuote, setRefundQuote] = useState<RefundQuoteResponse | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSuccess, setRefundSuccess] = useState<RefundSuccessResponse | null>(null);

  const [refundType, setRefundType] = useState<"full" | "partial">("full");
  const [refundAmountInput, setRefundAmountInput] = useState<string>("");
  const [refundSpeed, setRefundSpeed] = useState<"normal" | "optimum">("optimum");
  const [refundReason, setRefundReason] = useState<string>("GUEST_CANCELLATION");
  const [customDeduction, setCustomDeduction] = useState<string>("0");
  const [seatsToRestore, setSeatsToRestore] = useState<number>(1);
  const [restoreSeatsChecked, setRestoreSeatsChecked] = useState<boolean>(true);
  const [refundNotes, setRefundNotes] = useState<string>("");

  useEffect(() => {
    if (!booking) return;
    let active = true;

    async function loadPreview() {
      if (!booking) return;
      setRefundError(null);
      setRefundSuccess(null);
      setRefundType("full");
      setRefundAmountInput(String(booking.totalAmountInr));
      setSeatsToRestore(booking.pax);
      setRestoreSeatsChecked(true);
      setRefundNotes("");
      setIsLoadingQuote(true);

      try {
        const res = await fetch("/api/admin/refunds/preview/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingNumber: booking.bookingNumber,
            reason: "GUEST_CANCELLATION",
          }),
        });
        const json = await res.json();
        const data = (json.data || json) as RefundQuoteResponse;
        if (!active) return;
        if (res.ok) {
          setRefundQuote(data);
          if (data.quote?.suggestedDeduction !== undefined) {
            setCustomDeduction(String(data.quote.suggestedDeduction));
          }
        } else {
          setRefundError(data.error || "Failed to calculate refund preview");
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Failed to load refund preview";
        setRefundError(msg);
      } finally {
        if (active) setIsLoadingQuote(false);
      }
    }

    loadPreview();
    return () => {
      active = false;
    };
  }, [booking]);

  if (!booking) return null;

  const handleExecuteRefund = async () => {
    setRefundError(null);
    setIsSubmitting(true);

    try {
      const amount =
        refundType === "full"
          ? refundQuote?.payment?.remainingRefundable || booking.totalAmountInr
          : Number(refundAmountInput);

      const payload = {
        bookingNumber: booking.bookingNumber,
        amount,
        speed: refundSpeed,
        reason: refundReason,
        deductionAmount: Number(customDeduction) || 0,
        restoreSeats: restoreSeatsChecked,
        seatsToRestore: restoreSeatsChecked ? seatsToRestore : 0,
        adminNotes: refundNotes.trim() || undefined,
        policyApplied: refundQuote?.quote?.tierLabel,
      };

      const res = await fetch("/api/admin/refunds/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      const data = (json.data || json) as RefundSuccessResponse;

      if (!res.ok) {
        throw new Error(data.error || "Failed to process refund");
      }

      setRefundSuccess(data);
      await onRefundCompleted(data.booking?.status || "REFUNDED", {
        amount: data.refund?.amount || amount,
        refundNumber: data.refund?.refundNumber,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Refund failed";
      setRefundError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
    >
      <div className="bg-white rounded-[var(--radius-modal)] shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Issue refund:{" "}
              <span className="font-[family-name:var(--font-mono)]">{booking.bookingNumber}</span>
            </h3>
            <p className="text-xs text-slate-500">
              Direct Razorpay API disbursement &amp; seat restoration
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close refund modal"
            className="grid h-8 w-8 place-items-center rounded-[var(--radius-control)] text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <Icon name="close" size={16} strokeWidth={2} />
          </button>
        </div>

        {/* Success State */}
        {refundSuccess ? (
          <div className="space-y-4 py-2">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-[var(--radius-modal)] space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <Icon name="checkCircle" size={18} strokeWidth={2} className="text-emerald-600" />
                <span>Refund disbursed successfully</span>
              </div>
              <div className="text-xs text-emerald-900 space-y-1.5">
                <p>
                  Refund number:{" "}
                  <span className="font-[family-name:var(--font-mono)] font-bold">
                    {refundSuccess.refund?.refundNumber || "—"}
                  </span>
                </p>
                <p>
                  Gateway ID:{" "}
                  <span className="font-[family-name:var(--font-mono)] font-bold">
                    {refundSuccess.refund?.gatewayRefundId || "—"}
                  </span>
                </p>
                <p>
                  Amount:{" "}
                  <span className="font-bold">
                    ₹{refundSuccess.refund?.amount?.toLocaleString("en-IN")}
                  </span>
                </p>
                <p>
                  Bank ARN:{" "}
                  <span className="font-[family-name:var(--font-mono)] font-bold">
                    {refundSuccess.refund?.arn || "Pending acquirer issue"}
                  </span>
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <span>Booking status:</span>
                  {refundSuccess.booking?.status && (
                    <StatusBadge status={refundSuccess.booking.status} />
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-brand-crimson text-white rounded-[var(--radius-control)] text-xs font-semibold hover:bg-brand-crimson-deep transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Error Banner */}
            {refundError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-[var(--radius-control)] text-xs text-red-800">
                {refundError}
              </div>
            )}

            {/* Loading Quote Skeleton */}
            {isLoadingQuote ? (
              <div className="p-6 text-center space-y-2">
                <Spinner size={20} className="mx-auto text-brand-crimson" />
                <p className="text-xs text-slate-500">
                  Calculating cancellation policy &amp; gateway balance…
                </p>
              </div>
            ) : (
              <>
                {/* Policy / Balance Notice */}
                {refundQuote && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[var(--radius-modal)] space-y-1.5 text-xs">
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-500">Remaining refundable:</span>
                      <span className="font-bold text-slate-900">
                        ₹{refundQuote.payment?.remainingRefundable?.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Policy tier:</span>
                      <span className="text-brand-crimson font-semibold">
                        {refundQuote.quote?.tierLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                      {refundQuote.quote?.policyNotes}
                    </p>
                  </div>
                )}

                {/* Refund Type Selector */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Refund scope
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRefundType("full")}
                      className={`p-2.5 rounded-[var(--radius-control)] border text-xs font-medium text-left transition cursor-pointer ${
                        refundType === "full"
                          ? "border-emerald-600 bg-emerald-50/50 text-emerald-900 ring-1 ring-emerald-600"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="font-semibold block">Full cancellation</span>
                      <span className="text-[11px] text-slate-500">
                        Full remaining balance
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefundType("partial")}
                      className={`p-2.5 rounded-[var(--radius-control)] border text-xs font-medium text-left transition cursor-pointer ${
                        refundType === "partial"
                          ? "border-emerald-600 bg-emerald-50/50 text-emerald-900 ring-1 ring-emerald-600"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="font-semibold block">Partial reversal</span>
                      <span className="text-[11px] text-slate-500">
                        Custom amount or fee
                      </span>
                    </button>
                  </div>
                </div>

                {/* Partial Amount Input */}
                {refundType === "partial" && (
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Amount to disburse (INR)
                    </label>
                    <input
                      type="number"
                      value={refundAmountInput}
                      onChange={(e) => setRefundAmountInput(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-[var(--radius-input)] text-xs font-semibold focus:outline-hidden focus:border-brand-crimson"
                      placeholder="e.g. 50000"
                    />
                  </div>
                )}

                {/* Disbursement Speed */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Disbursement speed
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRefundSpeed("optimum")}
                      className={`p-2 rounded-[var(--radius-control)] border text-xs font-medium transition cursor-pointer ${
                        refundSpeed === "optimum"
                          ? "border-brand-crimson bg-brand-crimson/5 text-brand-crimson ring-1 ring-brand-crimson"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Instant (UPI / IMPS)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefundSpeed("normal")}
                      className={`p-2 rounded-[var(--radius-control)] border text-xs font-medium transition cursor-pointer ${
                        refundSpeed === "normal"
                          ? "border-brand-crimson bg-brand-crimson/5 text-brand-crimson ring-1 ring-brand-crimson"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Standard banking (5–7d)
                    </button>
                  </div>
                </div>

                {/* Reason Dropdown */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Reason for cancellation
                  </label>
                  <select
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-[var(--radius-input)] text-xs bg-white text-slate-900 focus:outline-hidden focus:border-brand-crimson"
                  >
                    <option value="GUEST_CANCELLATION">Guest Initiated Cancellation</option>
                    <option value="EXPEDITION_RESCHEDULED">Expedition Rescheduled by Operator</option>
                    <option value="FORCE_MAJEURE">Force Majeure / Weather Disruption</option>
                    <option value="MEDICAL_EMERGENCY">Medical Emergency</option>
                    <option value="SEAT_ADJUSTMENT">Seat Adjustment / Headcount Reduction</option>
                    <option value="OPERATOR_GOODWILL">Operator Courtesy &amp; Service Recovery</option>
                    <option value="DUPLICATE_PAYMENT">Duplicate Payment</option>
                    <option value="OTHER">Other / Custom</option>
                  </select>
                </div>

                {/* Seat Restoration */}
                <div className="p-3 bg-slate-50 rounded-[var(--radius-control)] border border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restoreSeatsChecked}
                      onChange={(e) => setRestoreSeatsChecked(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-brand-crimson"
                    />
                    <span>Restore seats back to circuit inventory</span>
                  </label>
                  {restoreSeatsChecked && (
                    <div className="flex items-center gap-2 pl-6">
                      <span className="text-[11px] text-slate-500">Seats to restore:</span>
                      <input
                        type="number"
                        min="1"
                        max={booking.pax || 12}
                        value={seatsToRestore}
                        onChange={(e) => setSeatsToRestore(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-16 px-2 py-1 text-xs border border-slate-300 rounded-[var(--radius-input)] bg-white"
                      />
                    </div>
                  )}
                </div>

                {/* Concierge Notes */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Internal notes / reason justification
                  </label>
                  <textarea
                    rows={2}
                    value={refundNotes}
                    onChange={(e) => setRefundNotes(e.target.value)}
                    placeholder="Internal notes (optional)…"
                    className="w-full px-3 py-2 border border-slate-300 rounded-[var(--radius-input)] text-xs focus:outline-hidden focus:border-brand-crimson"
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 border border-slate-200 rounded-[var(--radius-control)] text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleExecuteRefund}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-crimson hover:bg-brand-crimson-deep text-white rounded-[var(--radius-control)] text-xs font-semibold transition shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting && <Spinner size={13} className="text-white" />}
                    <span>Issue refund</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
