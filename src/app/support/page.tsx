"use client";

import { CONSENT_MISSING, ConsentCheck, hasConsent } from "@/components/legal/ConsentCheck";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, ApiError } from "@/lib/client-api";
import { FieldError, TextField } from "@/components/booking/checkout";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { Spinner } from "@/components/ui/Spinner";
import { rupees } from "@/lib/format";
import { toast } from "sonner";
import { rememberTicketToken } from "@/lib/ticket-token-client";
import { useIntentKey } from "@/lib/use-intent-key";
import { useSession } from "@/lib/scout-session";
import { supportPhone } from "@/lib/site";

/** The team's real number for travellers on a trip, e.g. "+91 80 1234 5678". Unset hides the on-trip card. */
const SUPPORT_PHONE = supportPhone();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CATEGORIES = [
  { value: "GENERAL_CONCIERGE", label: "A question about a trip" },
  { value: "BOOKING_MODIFICATION", label: "Changing a booking" },
  { value: "TRANSIT_AND_PICKUP", label: "Pickup and travel" },
  { value: "STAY_AND_HOTEL", label: "The stay, room or food" },
  { value: "PAYMENT_AND_INVOICE", label: "Payment or invoice" },
  { value: "CANCELLATION_REFUND", label: "Cancelling, or a refund" },
  { value: "ON_TRIP_EMERGENCY", label: "Something is wrong on my trip" },
];

const PRIORITIES = [
  { value: "LOW", label: "I haven’t booked yet" },
  { value: "MEDIUM", label: "My trip is coming up" },
  { value: "HIGH", label: "I leave within 7 days" },
  { value: "URGENT", label: "I’m travelling now" },
];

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
    <Suspense fallback={<SupportSkeleton />}>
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
  const [errors, setErrors] = useState<{ name?: string; email?: string; subject?: string; message?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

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
    const wrong = {
      name: customerName.trim() ? undefined : "Enter your name.",
      email: EMAIL.test(customerEmail.trim()) ? undefined : "Enter an email we can reply to.",
      subject: subject.trim() ? undefined : "Say what it’s about in a few words.",
      message: message.trim() ? undefined : "Write your message.",
    };
    setErrors(wrong);
    const first = (["name", "email", "subject", "message"] as const).find((k) => wrong[k]);
    if (first) {
      document.getElementById(`t-${first}`)?.focus();
      return;
    }
    if (!hasConsent(e.currentTarget as HTMLFormElement)) {
      setSubmitError(CONSENT_MISSING);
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
      const msg = err instanceof ApiError ? err.message : "That didn’t send. Check your connection and try again.";
      setSubmitError(msg);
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
      const msg = "Enter your booking number. It starts with OXD-BK.";
      setBookingError(msg);
      return;
    }

    if (!contact) {
      const msg = "Enter the email or phone number you booked with.";
      setBookingError(msg);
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
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "We couldn’t check that just now. Try again.";
      setBookingError(msg);
    } finally {
      setCheckingBooking(false);
    }
  }

  // Copy Bank ARN
  const handleCopyArn = (arn: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(arn);
      setCopiedArn(true);
      toast.success("Bank reference copied", { description: arn });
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
      setSubject(`My refund for ${bk.bookingNumber}`);
      setMessage(
        `Hi,\n\nI'd like an update on the refund for my booking ${bk.bookingNumber} (${bk.package.name}).\nRefund number: ${bk.refund.refundNumber}\nAmount: ₹${bk.refund.amount.toLocaleString("en-IN")}\nBank reference: ${bk.refund.arn || "not issued yet"}\n\nThank you.`
      );
    } else {
      setCategory("BOOKING_MODIFICATION");
      setSubject(`About my booking ${bk.bookingNumber}`);
    }
    document.getElementById("write")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      setLookupError(err instanceof ApiError ? err.message : "We couldn't check that just now. Try again.");
      setSearchingTickets(false);
    }
  }

  const pill = (on: boolean) => `flex-1 cursor-pointer rounded-full px-4 text-base font-semibold transition-colors duration-quick ${on ? "bg-ink text-ivory" : "text-ink-soft hover:text-ink"}`;
  const primary = "inline-flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-crimson px-7 text-base font-semibold text-white transition-colors hover:bg-crimson-deep disabled:cursor-default disabled:opacity-70";
  const quiet = "inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-paper-0 px-6 text-base font-semibold text-ink transition-colors hover:bg-white disabled:cursor-default disabled:opacity-70";

  return (
    <div className="surface-paper">
      <section className="oxd-hero bg-sky-soft">
        <div className="wrap px-5 pb-14 pt-3 md:px-8 lg:pb-24 lg:pt-8 xl:px-14">
          {backLink ? (
            <Link href={backLink.href} className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-ink underline-offset-4 hover:underline">
              <HouseIcon name="arrowLeft" size={20} />
              {backLink.label}
            </Link>
          ) : (
            <Link href="/help/" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-ink underline-offset-4 hover:underline">
              <HouseIcon name="arrowLeft" size={20} />
              Help
            </Link>
          )}
          <h1 className="mt-3 text-[clamp(2rem,8.6vw,2.625rem)] font-bold leading-[1.06] tracking-[-0.034em] text-ink lg:mt-6 lg:text-[clamp(2.75rem,4.1vw,3.75rem)] lg:leading-[1.02]">Ask us anything.</h1>
          <p className="mt-3 max-w-[46ch] text-base leading-relaxed text-ink-soft lg:mt-5 lg:text-lg">Write to the team, or see where your booking or refund stands.</p>
          {SUPPORT_PHONE ? (
            <a href={`tel:${SUPPORT_PHONE.e164}`} className="mt-5 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-paper-0 pl-5 pr-6 text-base font-semibold text-ink transition-colors hover:bg-white">
              <HouseIcon name="phone" size={20} />
              <span>
                Travelling now? <span className="tnum">{SUPPORT_PHONE.display}</span>
              </span>
            </a>
          ) : null}
        </div>
      </section>

      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 px-5 pb-20 pt-10 md:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-20 lg:pb-32 lg:pt-16 xl:gap-28 xl:px-14">
        <section id="write" aria-labelledby="write-h" className="grid scroll-mt-24 gap-6">
          <div className="grid gap-1.5">
            <h2 id="write-h" className="h-section text-ink">Write to the team</h2>
            <p className="text-base leading-snug text-ink-soft lg:text-lg">We email you a link to the conversation, so you can read our reply and write back.</p>
          </div>
          <form onSubmit={handleSubmitTicket} className="grid gap-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="t-name" label="Your name" autoComplete="name" value={customerName} onValue={setCustomerName} error={errors.name} />
              <TextField id="t-email" label="Email" type="email" inputMode="email" autoComplete="email" value={customerEmail} onValue={setCustomerEmail} error={errors.email} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField id="t-phone" label="Phone" optional type="tel" autoComplete="tel" placeholder="+91 98765 43210" value={customerPhone} onValue={setCustomerPhone} />
              <TextField id="t-booking" label="Booking number" optional autoComplete="off" placeholder="OXD-BK-2026-00001" value={bookingNumber} onValue={setBookingNumber} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="field content-start">
                <label htmlFor="t-cat">What it&rsquo;s about</label>
                <select id="t-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field content-start">
                <label htmlFor="t-pri">When you travel</label>
                <select id="t-pri" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <TextField id="t-subject" label="Subject" placeholder="When will my refund arrive?" value={subject} onValue={setSubject} error={errors.subject} />
            <div className="field">
              <label htmlFor="t-message">Message</label>
              <textarea id="t-message" rows={5} placeholder="Dates and names help." value={message} aria-invalid={errors.message ? true : undefined} aria-describedby={errors.message ? "t-message-error" : undefined} onChange={(e) => setMessage(e.target.value)} className="leading-relaxed" />
              {errors.message ? <FieldError id="t-message-error">{errors.message}</FieldError> : null}
            </div>
            <ConsentCheck />
            {submitError ? <FieldError id="t-send-error">{submitError}</FieldError> : null}
            <div>
              <button type="submit" disabled={submitting} aria-busy={submitting} className={`${primary} w-full sm:w-auto sm:min-w-[12rem]`}>
                {submitting ? <Spinner size={18} /> : null}
                {submitting ? "Sending" : "Send message"}
              </button>
            </div>
          </form>
        </section>

        <aside className="grid gap-10 lg:sticky lg:top-24">
          <section aria-label="Look something up" className="grid gap-5 rounded-[32px] bg-honey-soft p-5 sm:p-7">
            <div className="flex h-12 rounded-full bg-paper-0/70 p-1">
              <button type="button" aria-pressed={activeTab === "booking_status"} onClick={() => setActiveTab("booking_status")} className={pill(activeTab === "booking_status")}>
                My booking
              </button>
              <button type="button" aria-pressed={activeTab === "track_ticket"} onClick={() => setActiveTab("track_ticket")} className={pill(activeTab === "track_ticket")}>
                My messages
              </button>
            </div>

            {activeTab === "booking_status" ? (
              <>
                <form onSubmit={handleCheckBookingStatus} className="grid gap-4" noValidate>
                  <TextField id="chk-ref" label="Booking number" autoComplete="off" placeholder="OXD-BK-2026-00001" value={chkBookingRef} onValue={setChkBookingRef} />
                  <TextField id="chk-contact" label="Email or phone you booked with" autoComplete="email" value={chkContact} onValue={setChkContact} />
                  {bookingError ? <FieldError id="chk-error">{bookingError}</FieldError> : null}
                  <button type="submit" disabled={checkingBooking} aria-busy={checkingBooking} className={quiet}>
                    {checkingBooking ? <Spinner size={18} /> : null}
                    {checkingBooking ? "Checking" : "See where it stands"}
                  </button>
                </form>
                {bookingResult ? <BookingResult booking={bookingResult} copied={copiedArn} onCopy={handleCopyArn} onAsk={() => handlePrefillTicketFromBooking(bookingResult)} /> : null}
              </>
            ) : (
              <form onSubmit={handleLookupTickets} className="grid gap-4" noValidate>
                <TextField id="lk-num" label="Message number" autoComplete="off" placeholder="OXD-TK-2026-104823" value={lookupNumber} onValue={setLookupNumber} />
                <TextField id="lk-email" label="Email you wrote from" type="email" inputMode="email" autoComplete="email" value={lookupEmail} onValue={setLookupEmail} />
                {lookupError ? <FieldError id="lk-error">{lookupError}</FieldError> : null}
                <button type="submit" disabled={searchingTickets} aria-busy={searchingTickets} className={quiet}>
                  {searchingTickets ? <Spinner size={18} /> : null}
                  {searchingTickets ? "Opening" : "Open the conversation"}
                </button>
                <p className="text-[0.9375rem] leading-snug text-ink-soft">The number is in the email we sent when you wrote. The link in it opens the conversation too.</p>
              </form>
            )}
          </section>
          <p className="text-base leading-normal text-ink-soft">
            The answer may be on{" "}
            <Link href="/help/" className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">Help</Link> or in the{" "}
            <Link href="/policies/cancellation/" className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">cancellation policy</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}

const STATUS: Record<string, string> = {
  PENDING: "Waiting for your payment.",
  PAYMENT_INITIATED: "Waiting for your payment.",
  CONFIRMED: "Your booking is confirmed.",
  CANCELLED: "This booking is cancelled.",
  EXPIRED: "The payment didn’t finish in time, so the seats were released.",
  COMPLETED: "This trip is over. Thank you for coming.",
  REFUND_PENDING: "Cancelled, and your refund is on its way.",
  REFUNDED: "Cancelled, and your refund is done.",
};

/** What we found: one sentence, the trip, and the refund if there is one. */
function BookingResult({ booking, copied, onCopy, onAsk }: { booking: BookingStatusResult; copied: boolean; onCopy: (arn: string) => void; onAsk: () => void }) {
  const r = booking.refund;
  const row = "flex items-baseline justify-between gap-4";
  return (
    <div aria-live="polite" className="grid gap-4 border-t border-ink/10 pt-5">
      <div>
        <p className="text-xl font-bold leading-snug tracking-[-0.02em] text-ink">{STATUS[booking.status] ?? "We found your booking."}</p>
        <p className="mt-1 text-base leading-snug text-ink-soft">{booking.package.name}</p>
      </div>
      <dl className="grid gap-2 text-base text-ink">
        <div className={row}><dt className="text-ink-soft">Booked by</dt><dd className="text-right font-semibold">{booking.leadName}</dd></div>
        <div className={row}><dt className="text-ink-soft">Price</dt><dd className="tnum font-semibold">{rupees(booking.financials.totalAmount)}</dd></div>
        {r ? (
          <>
            <div className={row}><dt className="text-ink-soft">{r.status === "PROCESSED" ? "Refunded" : r.status === "FAILED" ? "Refund didn’t go through" : "Refund on its way"}</dt><dd className="tnum font-semibold">{rupees(r.amount)}</dd></div>
            {r.deductionAmount > 0 ? <div className={row}><dt className="text-ink-soft">Kept as the cancellation fee</dt><dd className="tnum font-semibold">{rupees(r.deductionAmount)}</dd></div> : null}
            <div className={row}><dt className="text-ink-soft">Refund number</dt><dd className="tnum min-w-0 break-all text-right font-semibold">{r.refundNumber}</dd></div>
            <div className={row}>
              <dt className="text-ink-soft">Bank reference</dt>
              <dd className="min-w-0 text-right font-semibold">
                {r.arn ? (
                  <button type="button" onClick={() => onCopy(r.arn ?? "")} className="tnum inline-flex min-h-11 cursor-pointer items-center gap-2 break-all underline decoration-ink/30 underline-offset-4">
                    {r.arn}
                    <HouseIcon name={copied ? "check" : "copy"} size={18} className="flex-none" />
                    <span className="sr-only">{copied ? "Copied" : "Copy"}</span>
                  </button>
                ) : (
                  "Not given yet"
                )}
              </dd>
            </div>
          </>
        ) : null}
      </dl>
      {r?.bankGuidance ? <p className="text-[0.9375rem] leading-snug text-ink-soft">{r.bankGuidance}</p> : null}
      <button type="button" onClick={onAsk} className="inline-flex min-h-11 cursor-pointer items-center justify-self-start text-base font-semibold text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
        Ask the team about this booking
      </button>
    </div>
  );
}

function SupportSkeleton() {
  return (
    <div className="surface-paper min-h-[100svh]" aria-busy="true" aria-label="Loading support">
      <div className="oxd-hero h-[250px] bg-sky-soft lg:h-[330px]" />
      <div className="wrap grid gap-5 px-5 pt-10 md:px-8 lg:max-w-none lg:pt-16 xl:px-14">
        <div className="oxd-skeleton h-8 w-52 rounded-full" />
        <div className="oxd-skeleton h-12 max-w-[640px] rounded-full" />
        <div className="oxd-skeleton h-12 max-w-[640px] rounded-full" />
        <div className="oxd-skeleton h-36 max-w-[640px] rounded-3xl" />
      </div>
    </div>
  );
}
