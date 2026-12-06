"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { CustomerBooking } from "./types";
import { rupees } from "@/lib/format";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { Modal, ModalFooter } from "@/components/ui/Modal";

interface BookingDetailModalProps {
  booking: CustomerBooking | null;
  onClose: () => void;
}

export function BookingDetailModal({ booking, onClose }: BookingDetailModalProps) {
  const [copiedBooking, setCopiedBooking] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const lastBookingRef = useRef<CustomerBooking | null>(booking);
  if (booking) {
    lastBookingRef.current = booking;
  }
  const activeBooking = booking ?? lastBookingRef.current;

  if (!activeBooking) return null;

  const handleCopyBooking = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(activeBooking.bookingNumber);
      setCopiedBooking(true);
      toast.success("Booking Number Copied", { description: activeBooking.bookingNumber });
      setTimeout(() => setCopiedBooking(false), 1800);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const isConfirmed = activeBooking.status === "CONFIRMED" || activeBooking.status === "COMPLETED";
  const isCancelled = activeBooking.status === "CANCELLED" || activeBooking.status === "REFUNDED";

  const statusBadge = isConfirmed
    ? "bg-ok-paper/10 text-ok-paper border-ok-paper/25"
    : isCancelled
    ? "bg-crimson/10 text-crimson-deep border-crimson/25"
    : "bg-warn-paper/10 text-warn-paper border-warn-paper/25";

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      size="lg"
      labelledBy="booking-detail-title"
      header={
        <div className="flex items-center gap-3">
          <span className="t-meta text-ink-muted">
            EXPEDITION VOUCHER
          </span>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 t-meta border ${statusBadge}`}>
            {activeBooking.status.replace("_", " ")}
          </span>
        </div>
      }
      footer={
        <ModalFooter layout="between">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePrintReceipt}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-4 t-body-sm font-semibold text-ink-soft hover:bg-paper-100 cursor-pointer transition-colors"
            >
              <Icon name="print" size={16} strokeWidth={2} className="text-ink-muted" />
              Print Tax Receipt
            </button>
            <Link
              href={`/support?booking=${encodeURIComponent(activeBooking.bookingNumber)}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-paper-line bg-paper-0 px-4 t-body-sm font-semibold text-ink-soft hover:bg-paper-100 transition-colors"
            >
              <Icon name="chat" size={16} strokeWidth={2} className="text-ink-muted" />
              Concierge Chat
            </Link>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-10 min-w-[110px] rounded-full bg-ink px-5 t-label text-ivory hover:bg-ink-soft transition-colors cursor-pointer"
          >
            Done
          </button>
        </ModalFooter>
      }
    >
      <div ref={printRef} className="space-y-6">
        {/* Brand & Reference */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-paper-line">
          <div>
            <div className="inline-flex mb-2">
              <Logo tone="paper" size="sm" asLink={false} />
            </div>
            <h2 id="booking-detail-title" className="t-title-l text-ink">
              {activeBooking.package?.name || "Curated Expedition"}
            </h2>
            <p className="t-body-sm text-ink-muted mt-1">
              Destination: <strong className="text-ink capitalize">{activeBooking.package?.destination || "India"}</strong>
              {activeBooking.package?.durationDays ? ` · ${activeBooking.package.durationDays} Days / ${activeBooking.package.durationNights} Nights` : ""}
            </p>
          </div>
          <div className="text-right">
            <span className="t-meta text-ink-muted block">
              Booking Reference
            </span>
            <div className="flex items-center gap-2 mt-0.5 justify-end">
              <span className="font-mono t-body-sm font-bold text-ink">
                {activeBooking.bookingNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyBooking}
                className={`rounded-full border px-2.5 py-0.5 t-meta transition-colors cursor-pointer ${
                  copiedBooking
                    ? "border-ok-paper/30 bg-ok-paper/10 text-ok-paper"
                    : "border-paper-line text-ink-soft hover:bg-paper-100"
                }`}
                title="Copy booking number"
              >
                {copiedBooking ? "✓ Copied" : "Copy"}
              </button>
            </div>
            <span className="t-meta text-ink-muted mt-1 block">
              Booked on {new Date(activeBooking.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            </span>
          </div>
        </div>

        {/* Passenger Manifest */}
        <div>
          <h3 className="t-label text-ink-muted mb-3 flex items-center gap-2">
            <Icon name="users" size={16} strokeWidth={2} className="text-crimson" />
            Passenger Manifest ({activeBooking.manifest.length || activeBooking.travellers} Guests)
          </h3>
          <div className="rounded-3xl border border-paper-line overflow-hidden">
            <table className="w-full text-left t-body-sm">
              <thead className="bg-paper-50 border-b border-paper-line text-ink-muted t-meta">
                <tr>
                  <th className="py-2.5 px-4">#</th>
                  <th className="py-2.5 px-4">Traveller Name</th>
                  <th className="py-2.5 px-4">Age / Gender</th>
                  <th className="py-2.5 px-4">Dietary</th>
                  <th className="py-2.5 px-4">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-line/70">
                {activeBooking.manifest.length > 0 ? (
                  activeBooking.manifest.map((p, idx) => (
                    <tr key={idx} className="hover:bg-paper-50/50">
                      <td className="py-2.5 px-4 font-mono text-ink-muted">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-semibold text-ink">
                        {p.fullName || "Guest"}
                        {p.isLead && (
                          <span className="ml-2 rounded-full bg-crimson/10 border border-crimson/25 px-2 py-0.5 t-meta text-crimson-deep">
                            Lead
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-ink-soft">
                        {p.age ? `${p.age} yrs` : "—"} · {p.gender || "—"}
                      </td>
                      <td className="py-2.5 px-4 text-ink-soft">{p.dietary || activeBooking.dietary || "Standard"}</td>
                      <td className="py-2.5 px-4 t-meta text-ink-muted">
                        {p.isLead ? "Primary Contact" : "Companion"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-2.5 px-4 font-mono text-ink-muted">1</td>
                    <td className="py-2.5 px-4 font-semibold text-ink">{activeBooking.leadName}</td>
                    <td className="py-2.5 px-4 text-ink-soft">Adult</td>
                    <td className="py-2.5 px-4 text-ink-soft">{activeBooking.dietary || "Standard"}</td>
                    <td className="py-2.5 px-4 t-meta text-ink-muted">Lead Contact</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stay & Rooming Preferences */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-paper-line p-4 bg-paper-50/50">
            <span className="t-meta text-ink-muted block mb-1">
              Stay & Room Preference
            </span>
            <p className="t-body-sm font-semibold text-ink capitalize">
              {activeBooking.roomPreference === "single" ? "Single Room (Private Supplement)" : "Twin-share Room"}
            </p>
            <p className="t-body-sm text-ink-muted mt-1">
              Handpicked boutique heritage stays & desert camps.
            </p>
          </div>

          <div className="rounded-3xl border border-paper-line p-4 bg-paper-50/50">
            <span className="t-meta text-ink-muted block mb-1">
              Primary Contact Details
            </span>
            <p className="t-body-sm font-semibold text-ink">{activeBooking.leadPhone}</p>
            <p className="t-body-sm text-ink-muted truncate">{activeBooking.leadEmail}</p>
          </div>
        </div>

        {/* Emergency Contact */}
        {activeBooking.emergencyContact && (
          <div className="rounded-3xl border border-warn-paper/30 bg-warn-paper/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="t-meta text-warn-paper block">
                Designated Emergency Contact
              </span>
              <p className="t-body-sm font-semibold text-ink mt-0.5">
                {activeBooking.emergencyContact.name || "On File"} ({activeBooking.emergencyContact.relation || "Contact"})
              </p>
            </div>
            <p className="font-mono t-body-sm font-bold text-ink">
              {activeBooking.emergencyContact.phone || "—"}
            </p>
          </div>
        )}

        {/* Financial Breakdown & Tax Details */}
        <div>
          <h3 className="t-label text-ink-muted mb-3 flex items-center gap-2">
            <Icon name="wallet" size={16} strokeWidth={2} className="text-ok-paper" />
            Financial Ledger & Taxes (SAC 998552)
          </h3>
          <div className="rounded-3xl border border-paper-line p-4 space-y-2.5 t-body-sm">
            <div className="flex justify-between text-ink-soft">
              <span>Expedition Base Tariff ({activeBooking.travellers} {activeBooking.travellers === 1 ? "seat" : "seats"})</span>
              <span className="font-price font-medium">{rupees(activeBooking.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-ink-soft">
              <span>GST & Statutory Taxes (Included)</span>
              <span className="font-price font-medium">₹0.00 (All-inclusive)</span>
            </div>
            {activeBooking.gstin && (
              <div className="flex justify-between text-ink-soft pt-1 border-t border-paper-line/70">
                <span>B2B Corporate Invoice (GSTIN: {activeBooking.gstin})</span>
                <span className="font-medium text-ink">{activeBooking.companyName || "Corporate Account"}</span>
              </div>
            )}
            <div className="flex justify-between t-body-sm font-bold text-ink pt-2 border-t border-paper-line">
              <span>Total Expedition Value</span>
              <span className="font-price text-base text-ok-paper">{rupees(activeBooking.totalAmount)}</span>
            </div>
            {activeBooking.payments.length > 0 && (
              <div className="pt-2 t-meta text-ink-muted flex flex-wrap justify-between gap-2 border-t border-paper-line/70">
                <span>Gateway Ref: {activeBooking.payments[0].gatewayPaymentId || "Verified via Razorpay"}</span>
                <span className="capitalize">Method: {activeBooking.payments[0].paymentMethod || "UPI / Net Banking"}</span>
              </div>
            )}
          </div>
        </div>

        {/* Refund Notice (if cancelled) */}
        {activeBooking.latestRefund && (
          <div className="rounded-3xl border border-crimson/25 bg-crimson/5 p-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="t-meta text-crimson-deep">
                  Reversal & Refund Reconciled
                </span>
                <p className="t-body-sm font-bold text-ink mt-0.5">
                  {rupees(activeBooking.latestRefund.amount)} refunded
                </p>
              </div>
              <span className="rounded-full bg-crimson/10 border border-crimson/25 px-2.5 py-0.5 t-meta text-crimson-deep">
                {activeBooking.latestRefund.status}
              </span>
            </div>
            {activeBooking.latestRefund.arn && (
              <div className="mt-2 pt-2 border-t border-crimson/15 flex items-center justify-between t-body-sm text-ink-soft">
                <span>Bank Acquirer Ref (ARN):</span>
                <span className="font-mono font-bold text-ink">{activeBooking.latestRefund.arn}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
