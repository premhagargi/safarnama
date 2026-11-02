"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";

const CATEGORIES = [
  { value: "GENERAL_CONCIERGE", label: "General Concierge & Trip Inquiry" },
  { value: "BOOKING_MODIFICATION", label: "Booking Modification (Dates, Guests, Rooms)" },
  { value: "TRANSIT_AND_PICKUP", label: "Transit & Pickup (Delays, Flights, Transfers)" },
  { value: "STAY_AND_HOTEL", label: "Stay & Hotel (Room preferences, Check-in, Meals)" },
  { value: "PAYMENT_AND_INVOICE", label: "Payment & Tax Invoice (GST SAC 998552, EMI)" },
  { value: "CANCELLATION_REFUND", label: "Cancellation & Refund Request" },
  { value: "ON_TRIP_EMERGENCY", label: "On-Trip Emergency / SOS (Immediate Escalation)" },
];

const PRIORITIES = [
  { value: "LOW", label: "Low · General question before booking" },
  { value: "MEDIUM", label: "Medium · Upcoming trip coordination" },
  { value: "HIGH", label: "High · Trip starts within 7 days" },
  { value: "URGENT", label: "Urgent · Active travel emergency / transit delay" },
];

interface TicketSummary {
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  bookingNumber: string | null;
  createdAt: string;
  lastMessage: {
    senderRole: string;
    senderName: string;
    message: string;
    createdAt: string;
  } | null;
}

export default function SupportPage() {
  return (
    <Suspense fallback={<div className="wrap py-16 text-center text-ink-muted">Loading Concierge Hub…</div>}>
      <SupportContent />
    </Suspense>
  );
}

function SupportContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Prefill booking if arriving from /booking or email
  const prefillBooking = searchParams.get("booking") || "";

  // Ticket Form state
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [bookingNumber, setBookingNumber] = useState(prefillBooking);
  const [category, setCategory] = useState("GENERAL_CONCIERGE");
  const [priority, setPriority] = useState("MEDIUM");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Ticket Lookup state
  const [lookupNumber, setLookupNumber] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [searching, setSearching] = useState(false);
  const [existingTickets, setExistingTickets] = useState<TicketSummary[] | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    if (prefillBooking) {
      setBookingNumber(prefillBooking);
    }
  }, [prefillBooking]);

  // Raise Ticket Submission
  async function handleSubmitTicket(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await api<{ ticketNumber: string }>("/api/support/tickets", {
        body: {
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim().toLowerCase(),
          customerPhone: customerPhone.trim() || undefined,
          bookingNumber: bookingNumber.trim() || undefined,
          category,
          priority,
          subject: subject.trim(),
          message: message.trim(),
        },
      });

      router.push(`/support/${encodeURIComponent(res.ticketNumber)}`);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Unable to submit ticket. Please check your connection.");
      setSubmitting(false);
    }
  }

  // Lookup Existing Tickets
  async function handleLookupTickets(e: FormEvent) {
    e.preventDefault();
    setLookupError(null);

    if (lookupNumber.trim()) {
      router.push(`/support/${encodeURIComponent(lookupNumber.trim().toUpperCase())}`);
      return;
    }

    if (!lookupEmail.trim()) {
      setLookupError("Please enter your Ticket Reference or Email address.");
      return;
    }

    setSearching(true);
    try {
      const res = await api<{ tickets: TicketSummary[] }>(
        `/api/support/tickets?email=${encodeURIComponent(lookupEmail.trim().toLowerCase())}`
      );
      setExistingTickets(res.tickets);
      if (res.tickets.length === 0) {
        setLookupError("No tickets found for this email address.");
      }
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : "Failed to search tickets.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="surface-paper min-h-[90svh] py-12 lg:py-20">
      <div className="wrap max-w-5xl grid gap-14">
        {/* Header */}
        <div className="grid gap-3 border-b border-paper-line pb-8">
          <p className="t-meta text-brass">ONE-X Concierge · Help & Resolution</p>
          <h1 className="t-display-l">
            Expedition Support & <em className="font-normal italic">Live Concierge.</em>
          </h1>
          <p className="max-w-2xl text-[1.0625rem] text-ink-muted">
            Have a question about an upcoming departure, need to modify your booking, or require immediate on-trip transit assistance? Raise a ticket below to chat directly with our concierge team.
          </p>
        </div>

        {/* 2-Column Layout: Raise Ticket (Left) & Track / Emergency (Right) */}
        <div className="grid gap-12 lg:grid-cols-[1fr_360px] lg:gap-16 items-start">
          {/* ── Left Column: Raise a Ticket Form ──────────────────────── */}
          <div className="border border-paper-line bg-paper-0 p-6 sm:p-10 shadow-xs">
            <div className="border-b border-paper-line pb-4 mb-6">
              <h2 className="t-heading-m">Raise a Concierge Ticket</h2>
              <p className="text-[0.875rem] text-ink-muted mt-1">
                You will receive an immediate confirmation email and a private chat link.
              </p>
            </div>

            {submitError && (
              <div className="mb-6 rounded border border-terracotta/40 bg-terracotta/5 p-4 text-[0.875rem] text-terracotta">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmitTicket} className="grid gap-5">
              {/* Linked Booking ID */}
              <div className="field">
                <label htmlFor="t-booking">
                  Booking Number <span className="text-ink-muted font-normal">(Optional, if regarding a booked trip)</span>
                </label>
                <input
                  id="t-booking"
                  placeholder="e.g. OXD-BK-2026-00001"
                  value={bookingNumber}
                  onChange={(e) => setBookingNumber(e.target.value)}
                  className="font-[family-name:var(--font-mono)]"
                />
              </div>

              {/* Contact Details */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label htmlFor="t-name">Your Full Name *</label>
                  <input
                    id="t-name"
                    required
                    placeholder="e.g. Vikramaditya Sharma"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="t-email">Email Address *</label>
                  <input
                    id="t-email"
                    type="email"
                    required
                    placeholder="e.g. vikram@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label htmlFor="t-phone">Mobile Phone (for SMS/WhatsApp alerts)</label>
                  <input
                    id="t-phone"
                    type="tel"
                    placeholder="e.g. +91 98765 43210"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="t-cat">Category *</label>
                  <select
                    id="t-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Priority & Subject */}
              <div className="field">
                <label htmlFor="t-pri">Urgency / Priority *</label>
                <select
                  id="t-pri"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="t-sub">Subject *</label>
                <input
                  id="t-sub"
                  required
                  placeholder="e.g. Requesting vegetarian meal for Varanasi morning aarti"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              {/* Message */}
              <div className="field">
                <label htmlFor="t-msg">Detailed Message *</label>
                <textarea
                  id="t-msg"
                  required
                  rows={5}
                  placeholder="Please describe your question or issue in detail so our concierge can assist promptly…"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary-paper w-full text-center mt-2"
              >
                {submitting ? "Opening Ticket…" : "Submit Ticket & Open Chat →"}
              </button>

              <p className="text-[0.75rem] text-ink-muted text-center">
                Average concierge response time: within 3 hours. Live chat stays active until resolved.
              </p>
            </form>
          </div>

          {/* ── Right Column: Track Ticket & Emergency Care ───────────── */}
          <div className="grid gap-8">
            {/* Track Existing Ticket */}
            <div className="border border-paper-line bg-paper-0 p-6 shadow-xs">
              <h3 className="t-heading-s">Track Existing Ticket</h3>
              <p className="text-[0.8125rem] text-ink-muted mt-1 mb-4">
                Enter your Ticket Reference or Email to view status and messages.
              </p>

              <form onSubmit={handleLookupTickets} className="grid gap-3">
                <div className="field">
                  <label htmlFor="lk-num">Ticket Reference Number</label>
                  <input
                    id="lk-num"
                    placeholder="e.g. OXD-TK-2026-10482"
                    value={lookupNumber}
                    onChange={(e) => setLookupNumber(e.target.value)}
                    className="font-[family-name:var(--font-mono)]"
                  />
                </div>

                <div className="text-center text-[0.75rem] text-ink-muted uppercase tracking-wider">— or by email —</div>

                <div className="field">
                  <label htmlFor="lk-email">Your Account Email</label>
                  <input
                    id="lk-email"
                    type="email"
                    placeholder="e.g. vikram@example.com"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                  />
                </div>

                {lookupError && (
                  <p className="text-[0.8125rem] text-terracotta">{lookupError}</p>
                )}

                <button
                  type="submit"
                  disabled={searching}
                  className="btn btn-ghost-paper w-full text-center mt-1"
                >
                  {searching ? "Searching…" : "Find Tickets →"}
                </button>
              </form>

              {/* Found Tickets List */}
              {existingTickets && existingTickets.length > 0 && (
                <div className="mt-5 border-t border-paper-line pt-4 grid gap-2.5">
                  <p className="t-meta text-ink-muted">Your Open Tickets ({existingTickets.length})</p>
                  {existingTickets.map((t) => (
                    <Link
                      key={t.ticketNumber}
                      href={`/support/${encodeURIComponent(t.ticketNumber)}`}
                      className="block rounded border border-paper-line bg-paper-50 p-3 hover:bg-white transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-[family-name:var(--font-mono)] text-[0.8125rem] font-semibold text-ink">
                          {t.ticketNumber}
                        </span>
                        <span className={`text-[0.6875rem] font-semibold uppercase ${
                          t.status === "OPEN" ? "text-warn-paper" : t.status === "RESOLVED" || t.status === "CLOSED" ? "text-ok-paper" : "text-brass"
                        }`}>
                          {t.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-[0.8125rem] font-medium text-ink truncate mt-1">{t.subject}</p>
                      {t.bookingNumber && (
                        <p className="text-[0.6875rem] text-ink-muted">Booking: {t.bookingNumber}</p>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Emergency Hotline Card */}
            <div className="border border-paper-line bg-night-900 text-ivory p-6 shadow-xs">
              <div className="flex items-center gap-2 text-brass text-[0.75rem] uppercase tracking-wider font-semibold mb-2">
                <span className="h-2 w-2 rounded-full bg-brass animate-pulse" />
                <span>On-Trip Duty Host</span>
              </div>
              <h3 className="text-[1.25rem] font-medium text-ivory leading-tight">
                Immediate Travel Assistance
              </h3>
              <p className="text-[0.8125rem] text-ivory-muted mt-2 leading-relaxed">
                If you are currently traveling and facing a transit disruption, airport transfer delay, or medical emergency, reach our 24/7 host desk directly:
              </p>
              <div className="mt-4 grid gap-2">
                <a
                  href="tel:+919876543210"
                  className="flex items-center justify-between rounded bg-night-800 border border-night-line px-3.5 py-2.5 text-[0.875rem] font-semibold text-ivory hover:border-brass transition-colors"
                >
                  <span>Concierge Hotline</span>
                  <span className="font-[family-name:var(--font-mono)] text-brass">+91 98765 43210</span>
                </a>
                <a
                  href="https://wa.me/919876543210"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded bg-night-800 border border-night-line px-3.5 py-2.5 text-[0.875rem] font-semibold text-ivory hover:border-brass transition-colors"
                >
                  <span>WhatsApp Priority Desk</span>
                  <span className="text-ok-night">Chat Now →</span>
                </a>
              </div>
            </div>

            {/* FAQs Link */}
            <div className="border border-paper-line bg-paper-0 p-5 text-center">
              <p className="text-[0.875rem] text-ink-muted mb-2">Need quick answers on policies?</p>
              <Link href="/help" className="link-arrow !text-[0.8125rem]">
                Browse Frequently Asked Questions <Icon name="arrow" size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
