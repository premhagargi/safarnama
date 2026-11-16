"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { CustomerBooking } from "./types";
import { rupees } from "@/lib/format";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";

interface BookingDetailModalProps {
  booking: CustomerBooking | null;
  onClose: () => void;
}

export function BookingDetailModal({ booking, onClose }: BookingDetailModalProps) {
  const printRef = useRef<HTMLDivElement>(null);

  if (!booking) return null;

  const handleCopyBooking = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(booking.bookingNumber);
      toast.success("Booking Number Copied", { description: booking.bookingNumber });
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const isConfirmed = booking.status === "CONFIRMED" || booking.status === "COMPLETED";
  const isCancelled = booking.status === "CANCELLED" || booking.status === "REFUNDED";
  const isPending = booking.status === "PENDING" || booking.status === "PAYMENT_INITIATED";

  const statusBadge = isConfirmed
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : isCancelled
    ? "bg-rose-50 text-rose-700 border-rose-200"
    : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex flex-col w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-500">
              EXPEDITION VOUCHER
            </span>
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${statusBadge}`}>
              {booking.status.replace("_", " ")}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close details"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div ref={printRef} className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
          {/* Brand & Reference */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <div className="inline-flex mb-2">
                <Logo tone="paper" size="sm" asLink={false} />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 font-[family-name:var(--font-sans)]">
                {booking.package?.name || "Curated Expedition"}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Destination: <strong className="text-slate-700 capitalize">{booking.package?.destination || "India"}</strong>
                {booking.package?.durationDays ? ` · ${booking.package.durationDays} Days / ${booking.package.durationNights} Nights` : ""}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-400 block">
                Booking Reference
              </span>
              <div className="flex items-center gap-2 mt-0.5 justify-end">
                <span className="font-[family-name:var(--font-mono)] text-sm font-bold text-slate-900">
                  {booking.bookingNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyBooking}
                  className="rounded border border-slate-200 px-1.5 py-0.5 text-[0.6875rem] text-slate-600 hover:bg-slate-50"
                  title="Copy booking number"
                >
                  Copy
                </button>
              </div>
              <span className="text-[0.6875rem] text-slate-400 mt-1 block">
                Booked on {new Date(booking.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </div>
          </div>

          {/* Passenger Manifest */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
              <svg className="h-4 w-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Passenger Manifest ({booking.manifest.length || booking.travellers} Guests)
            </h3>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[0.6875rem]">
                  <tr>
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Traveller Name</th>
                    <th className="py-2.5 px-4">Age / Gender</th>
                    <th className="py-2.5 px-4">Dietary</th>
                    <th className="py-2.5 px-4">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {booking.manifest.length > 0 ? (
                    booking.manifest.map((p, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {p.fullName || "Guest"}
                          {p.isLead && (
                            <span className="ml-2 rounded-full bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 text-[0.625rem] text-indigo-700 font-bold">
                              Lead
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          {p.age ? `${p.age} yrs` : "—"} · {p.gender || "—"}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{p.dietary || booking.dietary || "Standard"}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-500 uppercase text-[0.6875rem]">
                          {p.isLead ? "Primary Contact" : "Companion"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-slate-400">1</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{booking.leadName}</td>
                      <td className="py-2.5 px-4 text-slate-600">Adult</td>
                      <td className="py-2.5 px-4 text-slate-600">{booking.dietary || "Standard"}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-500 text-[0.6875rem]">Lead Contact</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stay & Rooming Preferences */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/40">
              <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Stay & Room Preference
              </span>
              <p className="text-sm font-semibold text-slate-800 capitalize">
                {booking.roomPreference === "single" ? "Single Room (Private Supplement)" : "Twin-share Room"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Handpicked boutique heritage stays & desert camps.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/40">
              <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Primary Contact Details
              </span>
              <p className="text-sm font-semibold text-slate-800">{booking.leadPhone}</p>
              <p className="text-xs text-slate-500 truncate">{booking.leadEmail}</p>
            </div>
          </div>

          {/* Emergency Contact */}
          {booking.emergencyContact && (
            <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-amber-800 block">
                  Designated Emergency Contact
                </span>
                <p className="text-sm font-semibold text-amber-950 mt-0.5">
                  {booking.emergencyContact.name || "On File"} ({booking.emergencyContact.relation || "Contact"})
                </p>
              </div>
              <p className="font-mono text-xs font-bold text-amber-900">
                {booking.emergencyContact.phone || "—"}
              </p>
            </div>
          )}

          {/* Financial Breakdown & Tax Details */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
              <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <line x1="2" y1="10" x2="22" y2="10" />
              </svg>
              Financial Ledger & Taxes (SAC 998552)
            </h3>
            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Expedition Base Tariff ({booking.travellers} {booking.travellers === 1 ? "seat" : "seats"})</span>
                <span className="font-mono font-medium">{rupees(booking.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST & Statutory Taxes (Included)</span>
                <span className="font-mono font-medium">₹0.00 (All-inclusive)</span>
              </div>
              {booking.gstin && (
                <div className="flex justify-between text-slate-600 pt-1 border-t border-slate-100">
                  <span>B2B Corporate Invoice (GSTIN: {booking.gstin})</span>
                  <span className="font-medium text-slate-800">{booking.companyName || "Corporate Account"}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Expedition Value</span>
                <span className="font-mono text-base text-emerald-700">{rupees(booking.totalAmount)}</span>
              </div>
              {booking.payments.length > 0 && (
                <div className="pt-2 text-[0.6875rem] text-slate-400 flex flex-wrap justify-between gap-2 border-t border-slate-100">
                  <span>Gateway Ref: {booking.payments[0].gatewayPaymentId || "Verified via Razorpay"}</span>
                  <span className="capitalize">Method: {booking.payments[0].paymentMethod || "UPI / Net Banking"}</span>
                </div>
              )}
            </div>
          </div>

          {/* Refund Notice (if cancelled) */}
          {booking.latestRefund && (
            <div className="rounded-xl border border-purple-200 bg-purple-50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-purple-700">
                    Reversal & Refund Reconciled
                  </span>
                  <p className="text-sm font-bold text-purple-900 mt-0.5">
                    {rupees(booking.latestRefund.amount)} refunded
                  </p>
                </div>
                <span className="rounded-full bg-purple-100 border border-purple-200 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
                  {booking.latestRefund.status}
                </span>
              </div>
              {booking.latestRefund.arn && (
                <div className="mt-2 pt-2 border-t border-purple-200/60 flex items-center justify-between text-xs text-purple-900">
                  <span>Bank Acquirer Ref (ARN):</span>
                  <span className="font-mono font-bold">{booking.latestRefund.arn}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintReceipt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
            >
              <svg className="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              Print Tax Receipt
            </button>
            <Link
              href={`/support?booking=${encodeURIComponent(booking.bookingNumber)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
            >
              <svg className="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Concierge Chat
            </Link>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
