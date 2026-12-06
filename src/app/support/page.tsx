"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { rupees } from "@/lib/format";
import { toast } from "sonner";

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

interface BookingStatusResult {
  bookingNumber: string;
  status: string;
  travellers: number;
  leadName: string;
  leadEmail: string;
  createdAt: string;
  package: {
    name: string;
    destination: string;
    duration: string;
    slug: string;
  };
  financials: {
    totalAmount: number;
    currency: string;
    payments: Array<{
      id: string;
      status: string;
      amount: number;
      method: string | null;
      gatewayPaymentId: string | null;
      date: string;
    }>;
  };
  refund: {
    refundNumber: string;
    gatewayRefundId: string | null;
    status: "PENDING" | "PROCESSED" | "FAILED";
    amount: number;
    deductionAmount: number;
    speed: string;
    arn: string | null;
    reason: string;
    policyApplied: string | null;
    bankGuidance: string | null;
    createdAt: string;
    processedAt: string | null;
    failureReason: string | null;
  } | null;
  tickets: Array<{
    ticketNumber: string;
    subject: string;
    status: string;
    priority: string;
    createdAt: string;
  }>;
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

  // Right column active tool tab
  const [activeTab, setActiveTab] = useState<"booking_status" | "track_ticket">("booking_status");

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

  // Booking & Refund Status state
  const [chkBookingRef, setChkBookingRef] = useState(prefillBooking);
  const [chkContact, setChkContact] = useState("");
  const [checkingBooking, setCheckingBooking] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingStatusResult | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [copiedArn, setCopiedArn] = useState(false);

  // Ticket Lookup state
  const [lookupNumber, setLookupNumber] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [searchingTickets, setSearchingTickets] = useState(false);
  const [existingTickets, setExistingTickets] = useState<TicketSummary[] | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    if (prefillBooking) {
      setBookingNumber(prefillBooking);
      setChkBookingRef(prefillBooking);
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

      toast.success("Concierge Ticket Raised", {
        description: `Ticket #${res.ticketNumber} registered. Redirecting to your concierge thread...`,
      });
      router.push(`/support/${encodeURIComponent(res.ticketNumber)}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Unable to submit ticket. Please check your network connection.";
      setSubmitError(msg);
      toast.error("Ticket Submission Failed", { description: msg });
      setSubmitting(false);
    }
  }

  // Lookup Booking & Refund Status
  async function handleCheckBookingStatus(e: FormEvent) {
    e.preventDefault();
    setBookingError(null);
    setBookingResult(null);

    const ref = chkBookingRef.trim();
    const contact = chkContact.trim();

    if (!ref) {
      const msg = "Please enter your Booking Reference (e.g. OXD-BK-2026-00001).";
      setBookingError(msg);
      toast.error("Missing Reference", { description: msg });
      return;
    }

    if (!contact) {
      const msg = "Please provide your registered Email or Mobile number for verification.";
      setBookingError(msg);
      toast.error("Missing Contact", { description: msg });
      return;
    }

    setCheckingBooking(true);
    try {
      const res = await api<{ booking: BookingStatusResult }>("/api/support/booking-status", {
        body: {
          bookingNumber: ref,
          identifier: contact,
        },
      });
      setBookingResult(res.booking);
      toast.success("Reservation Verified", {
        description: `Booking #${res.booking.bookingNumber} · Status: ${res.booking.status}`,
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "We could not verify this reservation. Please verify your reference number and contact information.";
      setBookingError(msg);
      toast.error("Reservation Not Found", { description: msg });
    } finally {
      setCheckingBooking(false);
    }
  }

  // Copy Bank ARN
  const handleCopyArn = (arn: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(arn);
      setCopiedArn(true);
      toast.success("Bank ARN Reference Copied", { description: arn });
      setTimeout(() => setCopiedArn(false), 3000);
    }
  };

  // Prefill Raise Ticket from Booking Result
  const handlePrefillTicketFromBooking = (bk: BookingStatusResult) => {
    setBookingNumber(bk.bookingNumber);
    setCustomerName(bk.leadName);
    setCustomerEmail(bk.leadEmail);
    if (bk.refund) {
      setCategory("CANCELLATION_REFUND");
      setSubject(`Inquiry regarding Refund for Booking ${bk.bookingNumber}`);
      setMessage(
        `Hello Concierge,\n\nI am inquiring regarding the refund status for my booking ${bk.bookingNumber} (${bk.package.name}).\nRefund Reference: ${bk.refund.refundNumber}\nAmount: ₹${bk.refund.amount.toLocaleString("en-IN")}\nBank ARN: ${bk.refund.arn || "Pending"}\n\nPlease advise.`
      );
    } else {
      setCategory("BOOKING_MODIFICATION");
      setSubject(`Support inquiry regarding Booking ${bk.bookingNumber}`);
    }
    window.scrollTo({ top: 380, behavior: "smooth" });
  };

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

    setSearchingTickets(true);
    try {
      const res = await api<{ tickets: TicketSummary[] }>(
        `/api/support/tickets?email=${encodeURIComponent(lookupEmail.trim().toLowerCase())}`
      );
      setExistingTickets(res.tickets);
      if (res.tickets.length === 0) {
        setLookupError("No active tickets found for this email address.");
      }
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : "Failed to search tickets.");
    } finally {
      setSearchingTickets(false);
    }
  }

  return (
    <div className="surface-paper min-h-[90svh] py-12 lg:py-20">
      <div className="wrap max-w-5xl grid gap-14">
        {/* Header */}
        <div className="grid gap-3 border-b border-paper-line pb-8">
          <p className="t-meta text-brass">ONE-X Concierge · Help &amp; Live Verification</p>
          <h1 className="t-display-l">
            Support &amp; <em className="font-normal italic">live help.</em>
          </h1>
          <p className="max-w-2xl text-[1.0625rem] text-ink-muted">
            Check the real-time settlement status of your booking and refund, or raise a private ticket to chat directly with our concierge specialist.
          </p>
        </div>

        {/* 2-Column Layout: Raise Ticket (Left) & Track / Status Tools (Right) */}
        <div className="grid gap-12 lg:grid-cols-[1fr_400px] lg:gap-14 items-start">
          {/* ── Left Column: Raise a Ticket Form ──────────────────────── */}
          <div className="rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-10 shadow-xs">
            <div className="border-b border-paper-line pb-4 mb-6">
              <h2 className="t-heading-m">Raise a Concierge Ticket</h2>
              <p className="text-[0.875rem] text-ink-muted mt-1">
                You will receive an immediate confirmation email and a private chat thread.
              </p>
            </div>

            {submitError && (
              <div className="mb-6 rounded-2xl border border-terracotta/40 bg-terracotta/5 p-4 text-[0.875rem] text-terracotta">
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
                  placeholder="e.g. Inquiring regarding refund settlement status"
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
                className="btn btn-primary-paper w-full text-center mt-2 flex items-center justify-center gap-2"
              >
                {submitting && <Spinner size={16} />}
                <span>{submitting ? "Opening Ticket…" : "Submit Ticket & Open Chat →"}</span>
              </button>

              <p className="text-[0.75rem] text-ink-muted text-center">
                Average concierge response time: within 3 hours. Live chat stays active until resolved.
              </p>
            </form>
          </div>

          {/* ── Right Column: Status Checks & Emergency Care ───────────── */}
          <div className="grid gap-6">
            {/* Status Tool Card with Two Tabs */}
            <div className="rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6 shadow-xs">
              <div className="flex border-b border-paper-line pb-3 mb-4 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("booking_status")}
                  className={`pb-1 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    activeTab === "booking_status"
                      ? "border-b-2 border-brass text-ink font-semibold"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Booking &amp; Refund Status
                </button>
                <span className="text-paper-line">|</span>
                <button
                  type="button"
                  onClick={() => setActiveTab("track_ticket")}
                  className={`pb-1 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    activeTab === "track_ticket"
                      ? "border-b-2 border-brass text-ink font-semibold"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Track Ticket
                </button>
              </div>

              {/* TAB 1: Booking & Refund Status Check */}
              {activeTab === "booking_status" && (
                <div className="space-y-4">
                  <p className="text-[0.8125rem] text-ink-muted">
                    Check payment receipts, cancellation timelines, and bank ARN settlement references.
                  </p>

                  <form onSubmit={handleCheckBookingStatus} className="grid gap-3">
                    <div className="field">
                      <label htmlFor="chk-ref">Booking Reference *</label>
                      <input
                        id="chk-ref"
                        required
                        placeholder="e.g. OXD-BK-2026-00001"
                        value={chkBookingRef}
                        onChange={(e) => setChkBookingRef(e.target.value)}
                        className="font-[family-name:var(--font-mono)] uppercase"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="chk-contact">Email or Mobile Phone *</label>
                      <input
                        id="chk-contact"
                        required
                        placeholder="e.g. vikram@example.com or +91..."
                        value={chkContact}
                        onChange={(e) => setChkContact(e.target.value)}
                      />
                    </div>

                    {bookingError && (
                      <div className="rounded-2xl border border-terracotta/40 bg-terracotta/5 p-3 text-xs text-terracotta">
                        {bookingError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={checkingBooking}
                      className="btn btn-ghost-paper w-full text-center flex items-center justify-center gap-2 mt-1 cursor-pointer"
                    >
                      {checkingBooking && <Spinner size={14} />}
                      <span>{checkingBooking ? "Verifying Record…" : "Check Booking & Refund Status →"}</span>
                    </button>
                  </form>

                  {/* Booking & Refund Live Result Card */}
                  {bookingResult && (
                    <div className="mt-5 border border-paper-line bg-paper-50/70 p-4 rounded-3xl space-y-4 text-xs">
                      {/* Header */}
                      <div className="flex items-center justify-between border-b border-paper-line pb-2.5">
                        <div>
                          <span className="font-mono font-bold text-ink text-sm">
                            {bookingResult.bookingNumber}
                          </span>
                          <p className="text-[0.6875rem] text-ink-muted">
                            {bookingResult.package.name} ({bookingResult.package.duration})
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase ${
                            bookingResult.status === "CONFIRMED"
                              ? "bg-emerald-100 text-emerald-800"
                              : bookingResult.status === "REFUNDED"
                              ? "bg-purple-100 text-purple-800"
                              : bookingResult.status === "CANCELLED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {bookingResult.status.replace(/_/g, " ")}
                        </span>
                      </div>

                      {/* Financial info */}
                      <div className="grid grid-cols-2 gap-2 text-ink-muted">
                        <div>
                          <span>Traveller:</span>
                          <p className="font-medium text-ink">{bookingResult.leadName}</p>
                        </div>
                        <div>
                          <span>Booking Value:</span>
                          <p className="font-price font-medium text-ink">{rupees(bookingResult.financials.totalAmount)}</p>
                        </div>
                      </div>

                      {/* Dedicated Refund Card (If present) */}
                      {bookingResult.refund ? (
                        <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[0.75rem] text-purple-900 uppercase tracking-wider flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full bg-purple-600 animate-pulse" />
                              Refund Details
                            </span>
                            <span className="rounded bg-purple-200 px-2 py-0.5 text-[0.625rem] font-bold text-purple-900 uppercase">
                              {bookingResult.refund.status}
                            </span>
                          </div>

                          <div className="space-y-1 font-mono text-[0.6875rem]">
                            <div className="flex justify-between">
                              <span className="text-purple-700">Refund Reference:</span>
                              <span className="font-bold text-purple-950">{bookingResult.refund.refundNumber}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-purple-700">Disbursed to Bank:</span>
                              <span className="font-bold text-emerald-700 font-price text-xs">
                                ₹{bookingResult.refund.amount.toLocaleString("en-IN")}
                              </span>
                            </div>
                            {bookingResult.refund.deductionAmount > 0 && (
                              <div className="flex justify-between text-ink-muted">
                                <span>Retained Cancellation Fee:</span>
                                <span className="font-price">₹{bookingResult.refund.deductionAmount.toLocaleString("en-IN")}</span>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span className="text-purple-700">Transfer Speed:</span>
                              <span className="font-medium text-purple-950">
                                {bookingResult.refund.speed === "optimum" ? "⚡ Instant UPI/IMPS" : "Standard 3–5 Days"}
                              </span>
                            </div>
                          </div>

                          {/* Bank ARN Box */}
                          <div className="rounded-2xl border border-purple-200 bg-white p-2.5 space-y-1.5">
                            <span className="text-[0.6875rem] text-purple-800 font-semibold block uppercase tracking-wider">
                              Acquiring Reference Number (Bank ARN)
                            </span>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-bold text-ink">
                                {bookingResult.refund.arn || "Generating ARN with Gateway"}
                              </span>
                              {bookingResult.refund.arn && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyArn(bookingResult.refund?.arn || "")}
                                  className="text-[0.6875rem] font-semibold text-brass hover:underline cursor-pointer"
                                >
                                  {copiedArn ? "✓ Copied" : "Copy ARN"}
                                </button>
                              )}
                            </div>
                            {bookingResult.refund.bankGuidance && (
                              <p className="text-[0.6875rem] text-purple-950/80 leading-relaxed font-sans pt-1 border-t border-purple-100">
                                {bookingResult.refund.bankGuidance}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-paper-line bg-paper-100 p-2.5 text-center text-ink-muted text-[0.75rem]">
                          No refund or cancellation on file for this booking. Reservation is active.
                        </div>
                      )}

                      {/* Action to raise pre-filled ticket */}
                      <button
                        type="button"
                        onClick={() => handlePrefillTicketFromBooking(bookingResult)}
                        className="w-full text-center text-[0.75rem] font-semibold text-brass hover:underline pt-1 cursor-pointer"
                      >
                        Need concierge help with this reservation? →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Track Support Ticket */}
              {activeTab === "track_ticket" && (
                <div className="space-y-4">
                  <p className="text-[0.8125rem] text-ink-muted">
                    Enter your Ticket Reference or Email to view conversation history.
                  </p>

                  <form onSubmit={handleLookupTickets} className="grid gap-3">
                    <div className="field">
                      <label htmlFor="lk-num">Ticket Reference Number</label>
                      <input
                        id="lk-num"
                        placeholder="e.g. OXD-TK-2026-10482"
                        value={lookupNumber}
                        onChange={(e) => setLookupNumber(e.target.value)}
                        className="font-[family-name:var(--font-mono)] uppercase"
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
                      disabled={searchingTickets}
                      className="btn btn-ghost-paper w-full text-center flex items-center justify-center gap-2 mt-1 cursor-pointer"
                    >
                      {searchingTickets && <Spinner size={14} />}
                      <span>{searchingTickets ? "Searching…" : "Find Tickets →"}</span>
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
                          className="block rounded-2xl border border-paper-line bg-paper-50 p-3.5 hover:bg-white transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-[family-name:var(--font-mono)] text-[0.8125rem] font-semibold text-ink">
                              {t.ticketNumber}
                            </span>
                            <span
                              className={`text-[0.6875rem] font-semibold uppercase ${
                                t.status === "OPEN"
                                  ? "text-warn-paper"
                                  : t.status === "RESOLVED" || t.status === "CLOSED"
                                  ? "text-ok-paper"
                                  : "text-brass"
                              }`}
                            >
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
              )}
            </div>

            {/* Emergency Hotline Card */}
            <div className="rounded-3xl border border-paper-line bg-night-900 text-ivory p-6 shadow-xs">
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
                  className="flex items-center justify-between rounded-full bg-night-800 border border-night-line px-4.5 py-2.5 text-[0.875rem] font-semibold text-ivory hover:border-brass transition-colors"
                >
                  <span>Concierge Hotline</span>
                  <span className="font-[family-name:var(--font-mono)] text-brass">+91 98765 43210</span>
                </a>
                <a
                  href="https://wa.me/919876543210"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-full bg-night-800 border border-night-line px-4.5 py-2.5 text-[0.875rem] font-semibold text-ivory hover:border-brass transition-colors"
                >
                  <span>WhatsApp Priority Desk</span>
                  <span className="text-ok-night">Chat Now →</span>
                </a>
              </div>
            </div>

            {/* FAQs Link */}
            <div className="rounded-3xl border border-paper-line bg-paper-0 p-5 text-center">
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
