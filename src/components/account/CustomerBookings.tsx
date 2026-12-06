"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CustomerBooking } from "./types";
import { rupees } from "@/lib/format";
import { BookingDetailModal } from "./BookingDetailModal";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";

interface CustomerBookingsProps {
  bookings: CustomerBooking[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function CustomerBookings({ bookings, isLoading, onRefresh }: CustomerBookingsProps) {
  const [filter, setFilter] = useState<"all" | "upcoming" | "completed" | "cancelled">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<CustomerBooking | null>(null);
  const [copiedNum, setCopiedNum] = useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    // Filter tab
    if (filter === "upcoming") {
      if (b.status === "CANCELLED" || b.status === "COMPLETED" || b.status === "REFUNDED") return false;
    } else if (filter === "completed") {
      if (b.status !== "COMPLETED") return false;
    } else if (filter === "cancelled") {
      if (b.status !== "CANCELLED" && b.status !== "REFUNDED") return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchNumber = b.bookingNumber.toLowerCase().includes(q);
      const matchName = b.package?.name?.toLowerCase().includes(q);
      const matchDest = b.package?.destination?.toLowerCase().includes(q);
      return matchNumber || matchName || matchDest;
    }

    return true;
  });

  const handleCopy = (bookingNumber: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(bookingNumber);
      setCopiedNum(bookingNumber);
      toast.success("Booking Reference Copied", { description: bookingNumber });
      setTimeout(() => setCopiedNum((c) => (c === bookingNumber ? null : c)), 1800);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Subtitle */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-paper-line">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
            My Bookings & Expeditions
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Track confirmed itineraries, download tax invoices, and access passenger manifests.
          </p>
        </div>
        <Link
          href="/tours"
          className="inline-flex items-center gap-2 rounded-full bg-crimson px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-crimson-deep transition-colors"
        >
          <span>Explore New Circuit</span>
          <span>→</span>
        </Link>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex rounded-full bg-paper-100 p-1 border border-paper-line max-w-md">
          {[
            { id: "all", label: "All Trips" },
            { id: "upcoming", label: "Upcoming" },
            { id: "completed", label: "Completed" },
            { id: "cancelled", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as any)}
              className={`flex-1 rounded-full py-2 px-3 text-xs font-semibold transition-all cursor-pointer ${
                filter === tab.id
                  ? "bg-paper-0 text-ink shadow-2xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reference or trip..."
            className="h-10 w-full rounded-full border border-paper-line bg-paper-0 pl-9 pr-4 text-xs text-ink placeholder:text-ink-muted outline-none focus:border-ink transition-colors"
          />
          <Icon
            name="search"
            size={16}
            strokeWidth={2}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-paper-line bg-paper-0">
          <Spinner size={24} className="text-crimson" />
          <p className="text-xs text-ink-muted font-medium">Loading your bookings…</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl border border-paper-line bg-paper-0 p-8">
          <div className="h-12 w-12 rounded-2xl bg-crimson/10 border border-crimson/20 flex items-center justify-center text-crimson mb-4">
            <Icon name="file" size={24} strokeWidth={1.8} />
          </div>
          <h3 className="text-base font-bold text-ink">
            {searchQuery ? "No matching bookings found" : "No bookings yet"}
          </h3>
          <p className="text-xs text-ink-muted max-w-sm mt-1 mb-6 leading-relaxed">
            {searchQuery
              ? "Try adjusting your search keywords or clear the filter."
              : "When you book your first ONEX journey it'll show up here with your vouchers, itinerary briefing, and direct support."}
          </p>
          <Link
            href="/tours"
            className="rounded-full bg-crimson px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-crimson-deep transition-colors inline-flex items-center gap-1.5"
          >
            <span>Explore Journeys</span>
            <span>→</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const isConfirmed = b.status === "CONFIRMED" || b.status === "COMPLETED";
            const isCancelled = b.status === "CANCELLED" || b.status === "REFUNDED";
            const statusBadge = isConfirmed
              ? "bg-ok-paper/10 text-ok-paper border-ok-paper/25"
              : isCancelled
              ? "bg-crimson/10 text-crimson-deep border-crimson/25"
              : "bg-warn-paper/10 text-warn-paper border-warn-paper/25";

            return (
              <div
                key={b.id}
                className="rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6 hover:border-ink-muted/60 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                {/* Trip Info Left */}
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wider border ${statusBadge}`}>
                      {b.status.replace("_", " ")}
                    </span>
                    <span className="text-paper-line">·</span>
                    <div className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-xs text-ink-soft font-semibold">
                      <span>{b.bookingNumber}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(b.bookingNumber)}
                        className={`rounded-full border px-2.5 py-0.5 text-[0.625rem] transition-colors cursor-pointer ${
                          copiedNum === b.bookingNumber
                            ? "border-ok-paper/30 bg-ok-paper/10 text-ok-paper font-semibold"
                            : "border-paper-line text-ink-muted hover:bg-paper-50"
                        }`}
                        title="Copy reference"
                      >
                        {copiedNum === b.bookingNumber ? "✓ Copied" : "Copy"}
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-ink tracking-tight">
                      {b.package?.name || "Curated Expedition"}
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {b.package?.destination ? <strong className="capitalize text-ink">{b.package.destination}</strong> : null}
                      {b.package?.durationDays ? ` · ${b.package.durationDays} Days / ${b.package.durationNights} Nights` : ""}
                      {` · ${b.travellers} ${b.travellers === 1 ? "Traveller" : "Travellers"}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-muted pt-1">
                    <div>
                      Primary Guest: <strong className="text-ink">{b.leadName}</strong>
                    </div>
                    <div>
                      Booked on:{" "}
                      <span className="text-ink-soft">
                        {new Date(b.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Price & Actions Right */}
                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between border-t lg:border-t-0 pt-4 lg:pt-0 border-paper-line gap-3">
                  <div className="text-left lg:text-right">
                    <span className="text-[0.6875rem] uppercase tracking-wider text-ink-muted font-semibold block">
                      Total Paid
                    </span>
                    <span className="font-price text-lg font-bold text-ink">
                      {rupees(b.totalAmount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(b)}
                      className="rounded-full border border-paper-line bg-paper-0 px-4 py-2 text-xs font-semibold text-ink hover:bg-paper-100 transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                    <Link
                      href={`/support?booking=${encodeURIComponent(b.bookingNumber)}`}
                      className="rounded-full border border-paper-line bg-paper-0 p-2 text-ink-muted hover:text-ink hover:bg-paper-100 transition-colors"
                      title="Concierge chat for this trip"
                    >
                      <Icon name="chat" size={16} strokeWidth={2} />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  );
}
