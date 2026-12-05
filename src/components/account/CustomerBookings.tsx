"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CustomerBooking } from "./types";
import { rupees } from "@/lib/format";
import { BookingDetailModal } from "./BookingDetailModal";
import { Spinner } from "@/components/ui/Spinner";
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
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            My Bookings & Expeditions
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track confirmed itineraries, download tax invoices, and access passenger manifests.
          </p>
        </div>
        <Link
          href="/tours"
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 transition-colors"
        >
          <span>Explore New Circuit</span>
          <span>→</span>
        </Link>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex rounded-full bg-slate-100 p-1 border border-slate-200/60 max-w-md">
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
              className={`flex-1 rounded-full py-2 px-3 text-xs font-semibold transition-all ${
                filter === tab.id
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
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
            className="h-10 w-full rounded-full border border-slate-200 bg-white pl-9 pr-4 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-slate-200 bg-white">
          <Spinner size={24} className="text-indigo-600" />
          <p className="text-xs text-slate-500 font-medium">Loading your bookings ledger…</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {searchQuery ? "No matching bookings found" : "No bookings yet"}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6 leading-relaxed">
            {searchQuery
              ? "Try adjusting your search keywords or clear the filter."
              : "When you book your first ONE-X journey it'll show up here — with your vouchers, expedition briefing, resident host contacts and manage links all one tap away."}
          </p>
          <Link
            href="/tours"
            className="rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors shadow-sm inline-flex items-center gap-1.5"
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
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : isCancelled
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : "bg-amber-50 text-amber-700 border-amber-200";

            return (
              <div
                key={b.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs hover:border-slate-300 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                {/* Trip Info Left */}
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wider border ${statusBadge}`}>
                      {b.status.replace("_", " ")}
                    </span>
                    <span className="text-slate-300">·</span>
                    <div className="flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-xs text-slate-600 font-semibold">
                      <span>{b.bookingNumber}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(b.bookingNumber)}
                        className={`rounded-full border px-2.5 py-0.5 text-[0.625rem] transition-colors cursor-pointer ${
                          copiedNum === b.bookingNumber
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                            : "border-slate-200 text-slate-500 hover:bg-slate-50"
                        }`}
                        title="Copy reference"
                      >
                        {copiedNum === b.bookingNumber ? "✓ Copied" : "Copy"}
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                      {b.package?.name || "Curated Expedition"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.package?.destination ? <strong className="capitalize text-slate-700">{b.package.destination}</strong> : null}
                      {b.package?.durationDays ? ` · ${b.package.durationDays} Days / ${b.package.durationNights} Nights` : ""}
                      {` · ${b.travellers} ${b.travellers === 1 ? "Traveller" : "Travellers"}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 pt-1">
                    <div>
                      Primary Guest: <strong className="text-slate-800">{b.leadName}</strong>
                    </div>
                    <div>
                      Booked on:{" "}
                      <span className="text-slate-700">
                        {new Date(b.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Price & Actions Right */}
                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100 gap-3">
                  <div className="text-left lg:text-right">
                    <span className="text-[0.6875rem] uppercase tracking-wider text-slate-400 font-semibold block">
                      Total Paid
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-lg font-bold text-slate-900">
                      {rupees(b.totalAmount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(b)}
                      className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                    <Link
                      href={`/support?booking=${encodeURIComponent(b.bookingNumber)}`}
                      className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors"
                      title="Concierge chat for this trip"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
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
