"use client";

import { CONSENT_MISSING, ConsentCheck, hasConsent } from "@/components/legal/ConsentCheck";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, guestMessage } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { rupees } from "@/lib/format";
import { toast } from "sonner";
import { rememberTicketToken } from "@/lib/ticket-token-client";
import { useIntentKey } from "@/lib/use-intent-key";
import { useSession } from "@/lib/scout-session";
import { supportPhone } from "@/lib/site";

type TicketField = "name" | "email" | "subject" | "message" | "consent";
const TICKET_FIELD_IDS: Record<TicketField, string> = {
  name: "t-name",
  email: "t-email",
  subject: "t-sub",
  message: "t-msg",
  consent: "t-consent",
};

/** The first thing to fix before the message can go, in the order the fields appear. */
function checkTicket(v: { name: string; email: string; subject: string; message: string; consent: boolean }) {
  if (!v.name) return { field: "name" as const, message: "Add your name, so the team knows who to reply to." };
  if (!v.email) return { field: "email" as const, message: "Add your email. Replies and your conversation link go there." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return { field: "email" as const, message: "That email doesn't look complete. Check it, like name@gmail.com." };
  if (!v.subject) return { field: "subject" as const, message: "Add a short subject, like \"When will my refund arrive?\"" };
  if (!v.message) return { field: "message" as const, message: "Tell us what you need, so the team can help on the first reply." };
  if (!v.consent) return { field: "consent" as const, message: CONSENT_MISSING };
  return null;
}

/** The team's real number for travellers on a trip, e.g. "+91 80 1234 5678". Unset hides the on-trip card. */
const SUPPORT_PHONE = supportPhone();

const CATEGORIES = [
  { value: "GENERAL_CONCIERGE", label: "A question about a trip" },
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

const BOOKING_STATUS: Record<string, string> = {
  PENDING: "Awaiting payment",
  PAYMENT_INITIATED: "Awaiting payment",
  CONFIRMED: "Confirmed",
  COMPLETED: "Trip completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Hold expired",
  REFUND_PENDING: "Refund on its way",
  REFUNDED: "Refunded",
};
const bookingStatusLabel = (s: string) => BOOKING_STATUS[s] ?? "Being updated";
const refundStatusLabel = (s: string) => ({ PENDING: "Being sent", PROCESSED: "Sent", FAILED: "Bank returned it, resending" })[s] ?? "Being updated";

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
    <Suspense fallback={<div className="wrap min-h-svh py-16 text-center text-ink-muted">Loading help…</div>}>
      <SupportContent />
    </Suspense>
  );
}

function SupportContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Prefill booking if arriving from /booking or email
  const prefillBooking = searchParams.get("booking") || "";
  // "Ask to cancel" on a booking opens the ticket form ready for a cancellation.
  const wantsCancel = searchParams.get("topic") === "cancel" && Boolean(prefillBooking);
  // Came here from a booking: offer the way back to it.
  const cameFrom = searchParams.get("from");
  const backLink = /^[A-Z0-9-]{6,40}$/.test(prefillBooking)
    ? cameFrom === "trip"
      ? { href: `/account/trips/${prefillBooking}/`, label: "Back to your trip" }
      : cameFrom === "booking"
        ? { href: `/booking/?n=${prefillBooking}`, label: "Back to your booking" }
        : null
    : null;

  // Right column active tool tab
  const [activeTab, setActiveTab] = useState<"booking_status" | "track_ticket">("booking_status");

  // Ticket Form state
  // Signed-in guests get their own details filled in; null means "not edited yet".
  const { me } = useSession();
  const [nameInput, setCustomerName] = useState<string | null>(null);
  const [emailInput, setCustomerEmail] = useState<string | null>(null);
  const [phoneInput, setCustomerPhone] = useState<string | null>(null);
  const customerName = nameInput ?? me?.name ?? "";
  const customerEmail = emailInput ?? me?.email ?? "";
  const customerPhone = phoneInput ?? me?.phone ?? "";
  const [bookingNumber, setBookingNumber] = useState(prefillBooking);
  const [category, setCategory] = useState(wantsCancel ? "CANCELLATION_REFUND" : "GENERAL_CONCIERGE");
  const [priority, setPriority] = useState("MEDIUM");
  const [subject, setSubject] = useState(wantsCancel ? `Cancel booking ${prefillBooking}` : "");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ticketField, setTicketField] = useState<{ field: TicketField; message: string } | null>(null);

  // Booking & Refund Status state
  const [chkBookingRef, setChkBookingRef] = useState(prefillBooking);
  const [contactInput, setChkContact] = useState<string | null>(null);
  const chkContact = contactInput ?? me?.email ?? "";
  const [checkingBooking, setCheckingBooking] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingStatusResult | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [copiedArn, setCopiedArn] = useState(false);

  // Ticket Lookup state
  const [lookupNumber, setLookupNumber] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [searchingTickets, setSearchingTickets] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const ticketIntent = useIntentKey();

  useEffect(() => {
    if (prefillBooking) {
      setBookingNumber(prefillBooking);
      setChkBookingRef(prefillBooking);
    }
  }, [prefillBooking]);

  // Raise Ticket Submission
  async function handleSubmitTicket(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    const problem = checkTicket({
      name: customerName.trim(),
      email: customerEmail.trim(),
      subject: subject.trim(),
      message: message.trim(),
      consent: hasConsent(e.currentTarget as HTMLFormElement),
    });
    setTicketField(problem);
    if (problem) {
      document.getElementById(TICKET_FIELD_IDS[problem.field])?.focus();
      return;
    }
    setSubmitting(true);

    try {
      const payload = {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim().toLowerCase(),
        customerPhone: customerPhone.trim() || undefined,
        bookingNumber: bookingNumber.trim() || undefined,
        category,
        priority,
        subject: subject.trim(),
        message: message.trim(),
      };
      // Same key on a retry, so a dropped connection never raises the ticket twice.
      const res = await api<{ ticketNumber: string; accessToken?: string }>("/api/support/tickets", {
        body: payload,
        idempotencyKey: ticketIntent.keyFor(payload),
      });
      ticketIntent.reset();
      if (res.accessToken) rememberTicketToken(res.ticketNumber, res.accessToken);

      toast.success("Your message is with the team", {
        description: `Ticket ${res.ticketNumber}. Opening your conversation now.`,
      });
      router.push(`/support/${encodeURIComponent(res.ticketNumber)}`);
    } catch (err) {
      const msg = guestMessage(err, "We couldn't send it. Check your connection and try again.");
      setSubmitError(msg);
      toast.error("Your message wasn't sent", { description: msg });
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
      setBookingError("Enter your booking reference. It's in your confirmation email, like OXD-BK-2026-000123.");
      document.getElementById("chk-ref")?.focus();
      return;
    }

    if (!contact) {
      setBookingError("Enter the email or mobile number you booked with, so we know it's you.");
      document.getElementById("chk-contact")?.focus();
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
      toast.success(`Booking ${res.booking.bookingNumber} found`, {
        description: bookingStatusLabel(res.booking.status),
      });
    } catch (err) {
      const msg =
        guestMessage(err, "We couldn't check that just now. Check your connection and try again.");
      setBookingError(msg);
      toast.error("Couldn't find that booking", { description: msg });
    } finally {
      setCheckingBooking(false);
    }
  }

  // Copy Bank ARN
  const handleCopyArn = (arn: string) => {
    const failed = () => toast.error("Couldn't copy the reference", { description: `Select ${arn} and copy it yourself.` });
    if (!navigator.clipboard?.writeText) return failed();
    navigator.clipboard
      .writeText(arn)
      .then(() => {
        setCopiedArn(true);
        toast.success("Bank reference copied", { description: arn });
        setTimeout(() => setCopiedArn(false), 3000);
      })
      .catch(failed);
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
        `Hi,\n\nI'd like an update on the refund for my booking ${bk.bookingNumber} (${bk.package.name}).\nRefund Reference: ${bk.refund.refundNumber}\nAmount: ₹${bk.refund.amount.toLocaleString("en-IN")}\nBank reference: ${bk.refund.arn || "not issued yet"}\n\nThank you.`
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
    if (searchingTickets) return;
    setLookupError(null);

    const ref = lookupNumber.trim().toUpperCase();
    const email = lookupEmail.trim().toLowerCase();
    if (!ref || !email) {
      setLookupError("Enter the ticket reference and the email you raised it with.");
      return;
    }

    setSearchingTickets(true);
    try {
      const res = await api<{ ticketNumber: string; accessToken: string }>(
        `/api/support/tickets/${encodeURIComponent(ref)}/access`,
        { body: { email } }
      );
      rememberTicketToken(res.ticketNumber, res.accessToken);
      router.push(`/support/${encodeURIComponent(res.ticketNumber)}`);
    } catch (err) {
      setLookupError(guestMessage(err, "We couldn't check that just now. Try again."));
      setSearchingTickets(false);
    }
  }

  return (
    <div className="surface-paper min-h-[90svh] py-12 lg:py-20">
      <div className="wrap max-w-5xl grid gap-14">
        {/* Header */}
        <div className="grid gap-3 border-b border-paper-line pb-8">
          {backLink && (
            <Link href={backLink.href} className="-mt-2 mb-2 inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-ink hover:text-brass">
              <Icon name="arrowLeft" size={16} />
              {backLink.label}
            </Link>
          )}
          <p className="t-meta text-brass">Help</p>
          <h1 className="t-display-l">
            Ask us <em className="font-normal italic">anything.</em>
          </h1>
          <p className="max-w-2xl text-[1.0625rem] text-ink-muted">
            Check where your booking or refund stands, or send the team a message. Your conversation stays private to you.
          </p>
        </div>

        {/* 2-Column Layout: Raise Ticket (Left) & Track / Status Tools (Right) */}
        <div className="grid gap-12 lg:grid-cols-[1fr_400px] lg:gap-14 items-start">
          {/* ── Left Column: Raise a Ticket Form ──────────────────────── */}
          <div className="rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-10 shadow-xs">
            <div className="border-b border-paper-line pb-4 mb-6">
              <h2 className="t-heading-m">Send the team a message</h2>
              <p className="text-[0.875rem] text-ink-muted mt-1">
                You will receive an immediate confirmation email and a private chat thread.
              </p>
            </div>

            {submitError && (
              <p role="alert" className="mb-6 rounded-2xl bg-paper-100 p-4 text-[0.9375rem] text-ink">
                {submitError} What you typed is still here.
              </p>
            )}

            <form onSubmit={handleSubmitTicket} onChange={() => ticketField && setTicketField(null)} noValidate className="grid gap-5">
              {/* Linked Booking ID */}
              <div className="field">
                <label htmlFor="t-booking">
                  Booking number <span className="text-ink-muted font-normal">(optional, if it&rsquo;s about a booking)</span>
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
                  <label htmlFor="t-name">Your full name</label>
                  <input
                    id="t-name"
                    aria-invalid={ticketField?.field === "name" || undefined}
                    aria-describedby={ticketField?.field === "name" ? "t-name-error" : undefined}
                    required
                    placeholder="e.g. Vikramaditya Sharma"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                  {ticketField?.field === "name" ? (
                    <p id="t-name-error" role="alert" className="text-[0.8125rem] text-crimson">{ticketField.message}</p>
                  ) : null}
                </div>
                <div className="field">
                  <label htmlFor="t-email">Email</label>
                  <input
                    id="t-email"
                    aria-invalid={ticketField?.field === "email" || undefined}
                    aria-describedby={ticketField?.field === "email" ? "t-email-error" : undefined}
                    type="email"
                    required
                    placeholder="e.g. vikram@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />
                  {ticketField?.field === "email" ? (
                    <p id="t-email-error" role="alert" className="text-[0.8125rem] text-crimson">{ticketField.message}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label htmlFor="t-phone">Mobile <span className="text-ink-muted font-normal">(optional, for WhatsApp updates)</span></label>
                  <input
                    id="t-phone"
                    type="tel"
                    placeholder="e.g. +91 98765 43210"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="t-cat">What it&rsquo;s about</label>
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
                <label htmlFor="t-pri">How urgent</label>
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
                <label htmlFor="t-sub">Subject</label>
                <input
                  id="t-sub"
                    aria-invalid={ticketField?.field === "subject" || undefined}
                    aria-describedby={ticketField?.field === "subject" ? "t-subject-error" : undefined}
                  required
                  placeholder="e.g. When will my refund arrive?"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
                  {ticketField?.field === "subject" ? (
                    <p id="t-subject-error" role="alert" className="text-[0.8125rem] text-crimson">{ticketField.message}</p>
                  ) : null}
              </div>

              {/* Message */}
              <div className="field">
                <label htmlFor="t-msg">Your message</label>
                <textarea
                  id="t-msg"
                    aria-invalid={ticketField?.field === "message" || undefined}
                    aria-describedby={ticketField?.field === "message" ? "t-message-error" : undefined}
                  required
                  rows={5}
                  placeholder="Tell us what you need. Include dates or names if they help."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="leading-relaxed"
                />
                  {ticketField?.field === "message" ? (
                    <p id="t-message-error" role="alert" className="text-[0.8125rem] text-crimson">{ticketField.message}</p>
                  ) : null}
              </div>

              <div className="grid gap-1.5">
                <ConsentCheck id="t-consent" />
                {ticketField?.field === "consent" ? (
                  <p role="alert" className="text-[0.8125rem] text-crimson">{ticketField.message}</p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary-paper w-full text-center mt-2 flex items-center justify-center gap-2"
              >
                {submitting && <Spinner size={16} />}
                <span>{submitting ? "Sending" : "Send message"}</span>
              </button>

              <p className="text-[0.75rem] text-ink-muted text-center">
                Our replies appear in your conversation, and you can write back there.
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
                    See your payment, any cancellation and where your refund is.
                  </p>

                  <form onSubmit={handleCheckBookingStatus} noValidate className="grid gap-3">
                    <div className="field">
                      <label htmlFor="chk-ref">Booking reference</label>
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
                      <label htmlFor="chk-contact">Email or mobile you booked with</label>
                      <input
                        id="chk-contact"
                        required
                        autoComplete="email"
                        placeholder="name@gmail.com or +91 98765 43210"
                        value={chkContact}
                        onChange={(e) => setChkContact(e.target.value)}
                      />
                    </div>

                    {bookingError && (
                      <p role="alert" className="text-[0.8125rem] text-crimson">
                        {bookingError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={checkingBooking}
                      className="btn btn-ghost-paper w-full text-center flex items-center justify-center gap-2 mt-1 cursor-pointer"
                    >
                      {checkingBooking && <Spinner size={14} />}
                      <span>{checkingBooking ? "Checking" : "Check booking and refund"}</span>
                    </button>
                  </form>

                  {/* Booking & Refund Live Result Card */}
                  {bookingResult && (
                    <div role="status" className="mt-5 space-y-4 rounded-3xl border border-paper-line bg-paper-0 p-4 text-sm">
                      <div className="flex items-start justify-between gap-3 border-b border-paper-line pb-3">
                        <div className="min-w-0">
                          <span className="font-semibold text-ink">{bookingResult.bookingNumber}</span>
                          <p className="text-[0.8125rem] text-ink-muted">
                            {bookingResult.package.name} ({bookingResult.package.duration})
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            bookingResult.status === "CONFIRMED" || bookingResult.status === "COMPLETED"
                              ? "bg-ok-paper/10 text-ok-paper"
                              : bookingResult.status === "CANCELLED" || bookingResult.status === "REFUNDED" || bookingResult.status === "EXPIRED"
                                ? "bg-paper-100 text-ink-soft"
                                : "bg-warn-paper/10 text-warn-paper"
                          }`}
                        >
                          {bookingStatusLabel(bookingResult.status)}
                        </span>
                      </div>

                      <dl className="grid grid-cols-2 gap-3">
                        <div>
                          <dt className="text-ink-muted">Lead traveller</dt>
                          <dd className="font-medium text-ink">{bookingResult.leadName}</dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Booking total</dt>
                          <dd className="font-price font-medium text-ink">{rupees(bookingResult.financials.totalAmount)}</dd>
                        </div>
                      </dl>

                      {bookingResult.refund ? (
                        <div className="space-y-3 rounded-2xl bg-paper-100 p-3.5">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-semibold text-ink">Refund</span>
                            <span className="rounded-full bg-paper-0 px-2.5 py-1 text-xs font-semibold text-ink-soft">
                              {refundStatusLabel(bookingResult.refund.status)}
                            </span>
                          </div>
                          <dl className="space-y-1.5">
                            <div className="flex justify-between gap-3">
                              <dt className="text-ink-muted">Refund reference</dt>
                              <dd className="font-medium text-ink">{bookingResult.refund.refundNumber}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-ink-muted">Amount</dt>
                              <dd className="font-price font-semibold text-ink">{rupees(bookingResult.refund.amount)}</dd>
                            </div>
                            {bookingResult.refund.deductionAmount > 0 && (
                              <div className="flex justify-between gap-3">
                                <dt className="text-ink-muted">Cancellation fee kept</dt>
                                <dd className="font-price text-ink">{rupees(bookingResult.refund.deductionAmount)}</dd>
                              </div>
                            )}
                            <div className="flex justify-between gap-3">
                              <dt className="text-ink-muted">How it&rsquo;s sent</dt>
                              <dd className="text-ink">{bookingResult.refund.speed === "optimum" ? "Instant, by UPI or IMPS" : "Standard, 3 to 5 working days"}</dd>
                            </div>
                          </dl>

                          <div className="space-y-1.5 rounded-2xl bg-paper-0 p-3">
                            <span className="block text-[0.8125rem] font-semibold text-ink-soft">Bank reference for your refund</span>
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium text-ink">{bookingResult.refund.arn || "Not issued yet"}</span>
                              {bookingResult.refund.arn && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyArn(bookingResult.refund?.arn || "")}
                                  className="min-h-11 cursor-pointer text-[0.8125rem] font-semibold text-brass hover:underline"
                                >
                                  {copiedArn ? "Copied" : "Copy reference"}
                                </button>
                              )}
                            </div>
                            {bookingResult.refund.bankGuidance && (
                              <p className="border-t border-paper-line pt-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                                {bookingResult.refund.bankGuidance}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="rounded-2xl bg-paper-100 p-3 text-center text-[0.8125rem] text-ink-soft">
                          {["CANCELLED", "EXPIRED"].includes(bookingResult.status)
                            ? "No refund is on file. If you paid for this booking, ask the team below."
                            : "No cancellation or refund on file for this booking."}
                        </p>
                      )}

                      {/* Action to raise pre-filled ticket */}
                      <button
                        type="button"
                        onClick={() => handlePrefillTicketFromBooking(bookingResult)}
                        className="w-full text-center text-[0.75rem] font-semibold text-brass hover:underline pt-1 cursor-pointer"
                      >
                        Ask the team about this booking
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Track Support Ticket */}
              {activeTab === "track_ticket" && (
                <div className="space-y-4">
                  <p className="text-[0.8125rem] text-ink-muted">
                    Both are in the email we sent when you raised the ticket. Its link also opens the thread directly.
                  </p>

                  <form onSubmit={handleLookupTickets} className="grid gap-3" noValidate>
                    <div className="field">
                      <label htmlFor="lk-num">Ticket reference</label>
                      <input
                        id="lk-num"
                        placeholder="OXD-TK-2026-104823"
                        value={lookupNumber}
                        onChange={(e) => setLookupNumber(e.target.value)}
                        autoComplete="off"
                        className="font-[family-name:var(--font-mono)] uppercase"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="lk-email">Email you raised it with</label>
                      <input
                        id="lk-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={lookupEmail}
                        onChange={(e) => setLookupEmail(e.target.value)}
                      />
                    </div>

                    <p role="alert" className="min-h-[1.25rem] text-[0.8125rem] text-terracotta">
                      {lookupError}
                    </p>

                    <button
                      type="submit"
                      disabled={searchingTickets}
                      aria-busy={searchingTickets}
                      className="btn btn-ghost-paper w-full text-center flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {searchingTickets && <Spinner size={14} />}
                      <span>{searchingTickets ? "Opening…" : "Open ticket"}</span>
                    </button>
                  </form>

                  <p className="text-[0.8125rem] text-ink-muted">
                    Signed in?{" "}
                    <Link href="/account/support" className="underline underline-offset-2 hover:text-ink">
                      All your tickets are in your account
                    </Link>
                    .
                  </p>
                </div>
              )}
            </div>

            {/* On-trip help: shown only once the real number is set (NEXT_PUBLIC_SUPPORT_PHONE). */}
            {SUPPORT_PHONE ? (
              <div className="rounded-3xl border border-paper-line bg-night-900 text-ivory p-6 shadow-xs">
                <h3 className="text-[1.25rem] font-medium text-ivory leading-tight">Travelling right now?</h3>
                <p className="text-[0.8125rem] text-ivory-muted mt-2 leading-relaxed">
                  For a missed transfer, a delay or a medical problem on your trip, call the team directly.
                </p>
                <div className="mt-4 grid gap-2">
                  <a
                    href={`tel:${SUPPORT_PHONE.e164}`}
                    className="flex items-center justify-between rounded-full bg-night-800 border border-night-line px-4.5 py-2.5 text-[0.875rem] font-semibold text-ivory hover:border-brass transition-colors"
                  >
                    <span>Call</span>
                    <span className="tnum text-brass">{SUPPORT_PHONE.display}</span>
                  </a>
                </div>
              </div>
            ) : null}

            {/* FAQs Link */}
            <div className="rounded-3xl border border-paper-line bg-paper-0 p-5 text-center">
              <p className="text-[0.875rem] text-ink-muted mb-2">Questions about cancellations or payments?</p>
              <Link href="/help" className="link-arrow !text-[0.8125rem]">
                Read the answers to common questions <Icon name="arrow" size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
