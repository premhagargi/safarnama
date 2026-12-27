"use client";

import { use, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { api, ApiError, guestMessage } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { rupees } from "@/lib/format";
import { toast } from "sonner";
import { absorbTicketTokenFromUrl, rememberTicketToken, ticketHeaders } from "@/lib/ticket-token-client";
import { useIntentKey } from "@/lib/use-intent-key";
import { supportPhone } from "@/lib/site";

/** The team's real number, set in NEXT_PUBLIC_SUPPORT_PHONE. Unset hides the phone line. */
const SUPPORT_PHONE = supportPhone();

const CATEGORY_LABEL: Record<string, string> = {
  GENERAL_CONCIERGE: "Question about a trip",
  BOOKING_MODIFICATION: "Change to a booking",
  TRANSIT_AND_PICKUP: "Transit and pickup",
  STAY_AND_HOTEL: "Stay and hotel",
  PAYMENT_AND_INVOICE: "Payment and invoice",
  CANCELLATION_REFUND: "Cancellation and refund",
  ON_TRIP_EMERGENCY: "On-trip emergency",
};
const PRIORITY_LABEL: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" };
const STATUS_LABEL: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING_ON_CUSTOMER: "Waiting for you",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};
const humanize = (v: string) => v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ");

const QUICK_REPLIES = [
  "Could you share my invoice / GST receipt?",
  "Can our team call me back on WhatsApp?",
  "Can you update me on my refund?",
];

interface MessageItem {
  id: string;
  senderRole: "CUSTOMER" | "CONCIERGE" | "SYSTEM";
  senderName: string;
  message: string;
  createdAt: string;
}

interface TicketDetail {
  ticketNumber: string;
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  subject: string;
  category: string;
  priority: string;
  status: "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED";
  assignedTo: string | null;
  resolutionNotes: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  booking: {
    bookingNumber: string;
    status?: string;
    travellers?: number;
    totalAmount?: number;
    packageName?: string;
    destination?: string;
    duration?: string;
    refund?: {
      refundNumber: string;
      gatewayRefundId: string | null;
      status: string;
      amount: number;
      deductionAmount: number;
      speed: string;
      arn: string | null;
      policyApplied: string | null;
      createdAt: string;
    } | null;
  } | null;
  messages: MessageItem[];
}

export default function TicketChatPage({
  params,
}: {
  params: Promise<{ ticketNumber: string }>;
}) {
  const { ticketNumber } = use(params);

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Message reply state
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"ticket" | "arn" | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const replyIntent = useIntentKey();

  // A ticket opens with its own link token, a session that owns it, or its email (see the gate below).
  const [locked, setLocked] = useState(false);
  const [gateEmail, setGateEmail] = useState("");
  const [gateError, setGateError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  // Fetch ticket details
  const fetchTicket = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api<TicketDetail>(`/api/support/tickets/${encodeURIComponent(ticketNumber)}`, {
        headers: ticketHeaders(ticketNumber),
      });
      setTicket(res);
      setLocked(false);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.code === "TICKET_LOCKED") {
        setLocked(true);
        setTicket(null);
      } else if (!silent) {
        setError(guestMessage(err, "Check your connection and try again."));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    absorbTicketTokenFromUrl(ticketNumber);
    fetchTicket();
    // Poll for new messages every 15 seconds
    const interval = setInterval(() => {
      fetchTicket(true);
    }, 15000);
    return () => clearInterval(interval);
  }, [ticketNumber]);

  // Scroll to bottom on messages update
  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [ticket?.messages.length]);

  // Submit new customer reply
  async function handleSendReply(e: FormEvent) {
    e.preventDefault();
    if (!replyText.trim() || sending) return;

    setSending(true);
    try {
      const message = replyText.trim();
      const newMsg = await api<MessageItem>(
        `/api/support/tickets/${encodeURIComponent(ticketNumber)}/messages`,
        {
          body: { message },
          headers: ticketHeaders(ticketNumber),
          idempotencyKey: replyIntent.keyFor({ ticketNumber, message }),
        }
      );
      replyIntent.reset();

      setTicket((prev) =>
        prev
          ? {
              ...prev,
              status: prev.status === "WAITING_ON_CUSTOMER" || prev.status === "RESOLVED" ? "IN_PROGRESS" : prev.status,
              messages: [...prev.messages, newMsg],
            }
          : null
      );
      setReplyText("");
      setActionMsg(null);
      toast.success("Message sent", {
        description: "The team replies here, and we email you when they do.",
      });
    } catch (err) {
      // Stays on screen until the next try; the message stays in the box.
      const msg = guestMessage(err, "We couldn't send it. Check your connection and try again.");
      setActionMsg(msg);
      toast.error("Your message wasn't sent", { description: msg });
    } finally {
      setSending(false);
    }
  }

  // Close ticket (confirmed via accessible in-app Modal instead of window.confirm)
  async function handleCloseTicket() {
    setClosing(true);
    try {
      await api(`/api/support/tickets/${encodeURIComponent(ticketNumber)}/close`, {
        body: { resolutionNotes: "Closed by customer via chat interface" },
        headers: ticketHeaders(ticketNumber),
      });
      setCloseModalOpen(false);
      setActionMsg(null);
      toast.success("Ticket closed", {
        description: "Thanks for letting us know it's sorted.",
      });
      fetchTicket();
    } catch (err) {
      const msg = guestMessage(err, "We couldn't close it. Check your connection and try again.");
      setActionMsg(msg);
      toast.error("Ticket not closed", { description: msg });
    } finally {
      setClosing(false);
    }
  }

  const formatTime = (iso: string) => {
    return new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="surface-paper min-h-[80svh] py-16 text-center">
        <p className="text-ink-muted">Loading your conversation…</p>
      </div>
    );
  }

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (unlocking) return;
    const email = gateEmail.trim();
    if (!email) {
      setGateError("Enter the email you raised this ticket with.");
      return;
    }
    setUnlocking(true);
    setGateError(null);
    try {
      const res = await api<{ accessToken: string }>(
        `/api/support/tickets/${encodeURIComponent(ticketNumber)}/access`,
        { body: { email } }
      );
      rememberTicketToken(ticketNumber, res.accessToken);
      await fetchTicket();
    } catch (err) {
      setGateError(guestMessage(err, "We couldn't check that just now. Try again."));
    } finally {
      setUnlocking(false);
    }
  }

  if (locked) {
    return (
      <div className="surface-paper min-h-[80svh] py-16">
        <div className="wrap max-w-md grid gap-5">
          <div className="grid gap-2">
            <p className="t-meta text-ink-muted">Ticket {ticketNumber}</p>
            <h1 className="t-display-m">Confirm it&apos;s you</h1>
            <p className="text-ink-muted">
              Enter the email you raised this ticket with. The link in our emails opens it straight away.
            </p>
          </div>
          <form onSubmit={handleUnlock} className="grid gap-3" noValidate>
            <div className="field">
              <label htmlFor="gate-email">Email</label>
              <input
                id="gate-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={gateEmail}
                onChange={(e) => setGateEmail(e.target.value)}
                aria-invalid={gateError ? true : undefined}
                aria-describedby="gate-error"
              />
            </div>
            <p id="gate-error" role="alert" className="min-h-[1.25rem] text-[0.875rem] text-terracotta">
              {gateError}
            </p>
            <button type="submit" className="btn btn-primary-paper justify-self-start" disabled={unlocking} aria-busy={unlocking}>
              {unlocking ? "Checking…" : "Open ticket"}
            </button>
          </form>
          <Link href="/support" className="link-arrow text-ink-muted hover:text-ink text-[0.875rem]">
            Back to support
          </Link>
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="surface-paper min-h-[80svh] py-16">
        <div className="wrap max-w-lg text-center grid gap-4">
          <p className="t-meta text-ink-muted">Ticket {ticketNumber}</p>
          <h1 className="t-display-m">We couldn&rsquo;t open this ticket.</h1>
          <p role="alert" className="text-ink-soft">{error || "Check the reference against the email we sent you."}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => void fetchTicket()} className="btn btn-primary-paper">
              Try again
            </button>
            <Link href="/support" className="btn btn-ghost-paper">
              Back to support
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isClosed = ticket.status === "CLOSED";

  return (
    <div className="surface-paper min-h-[90svh] py-8 lg:py-14">
      <div className="wrap max-w-4xl grid gap-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[0.8125rem]">
          <Link href="/support" className="link-arrow text-ink-muted hover:text-ink">
            ← Back to Support Hub
          </Link>
          <div className="flex items-center gap-2 text-ink-muted">
            <span>Ticket Reference:</span>
            <span className="font-[family-name:var(--font-mono)] font-semibold text-ink">
              {ticket.ticketNumber}
            </span>
            <button
              type="button"
              onClick={() => {
                if (navigator?.clipboard) {
                  navigator.clipboard.writeText(ticket.ticketNumber);
                  setCopiedKey("ticket");
                  toast.success("Ticket number copied", { description: ticket.ticketNumber });
                  setTimeout(() => setCopiedKey((c) => (c === "ticket" ? null : c)), 1800);
                }
              }}
              className={`rounded-full border px-2.5 py-0.5 text-[0.6875rem] transition-colors cursor-pointer ${
                copiedKey === "ticket"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                  : "border-paper-line text-ink-muted hover:text-ink"
              }`}
              title="Copy ticket number"
            >
              {copiedKey === "ticket" ? "✓ Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* Ticket Header Card */}
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-7 shadow-xs grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="grid gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="t-meta text-brass">
                  {CATEGORY_LABEL[ticket.category] ?? humanize(ticket.category)}
                </span>
                <span className="text-paper-line">·</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider ${
                  ticket.priority === "URGENT"
                    ? "bg-terracotta/10 text-terracotta border border-terracotta/30"
                    : ticket.priority === "HIGH"
                    ? "bg-brass/10 text-brass border border-brass/30"
                    : "bg-paper-100 text-ink-muted"
                }`}>
                  {PRIORITY_LABEL[ticket.priority] ?? humanize(ticket.priority)} priority
                </span>
              </div>
              <h1 className="t-heading-m text-ink leading-snug">{ticket.subject}</h1>
              <p className="text-[0.8125rem] text-ink-muted">
                Opened by <strong>{ticket.customerName}</strong> on {formatTime(ticket.createdAt)}
                {ticket.assignedTo ? ` · Handled by ${ticket.assignedTo}` : ""}
              </p>
            </div>

            {/* Status Pill & Action */}
            <div className="flex flex-col items-end gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.75rem] font-semibold uppercase tracking-wider ${
                ticket.status === "OPEN"
                  ? "bg-warn-paper/15 text-warn-paper border border-warn-paper/30"
                  : ticket.status === "RESOLVED" || ticket.status === "CLOSED"
                  ? "bg-ok-paper/15 text-ok-paper border border-ok-paper/30"
                  : "bg-brass/15 text-brass border border-brass/30"
              }`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {STATUS_LABEL[ticket.status] ?? humanize(ticket.status)}
              </span>

              {!isClosed && (
                <button
                  type="button"
                  disabled={closing}
                  onClick={() => setCloseModalOpen(true)}
                  className="text-[0.75rem] text-ink-muted hover:text-ink underline cursor-pointer"
                >
                  {closing ? "Closing…" : "Mark as Resolved"}
                </button>
              )}
            </div>
          </div>

          {/* Linked Booking Mini Banner */}
          {ticket.booking && (
            <div className="space-y-2 border-t border-paper-line pt-3 text-[0.8125rem]">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-paper-50/60 p-3.5 rounded-2xl">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-ink">Linked trip:</span>
                  <Link
                    href={`/account/trips/${encodeURIComponent(ticket.booking.bookingNumber)}/`}
                    className="font-[family-name:var(--font-mono)] text-brass font-medium underline-offset-2 hover:underline"
                  >
                    {ticket.booking.bookingNumber}
                  </Link>
                  {ticket.booking.packageName && (
                    <span className="text-ink-muted">· {ticket.booking.packageName}</span>
                  )}
                  {ticket.booking.duration && (
                    <span className="text-ink-muted">({ticket.booking.duration})</span>
                  )}
                </div>
                {ticket.booking.totalAmount && (
                  <span className="font-price font-medium text-ink">
                    Value: {rupees(ticket.booking.totalAmount)}
                  </span>
                )}
              </div>

              {/* Refund Info Banner if Present */}
              {ticket.booking.refund && (
                <div className="rounded-2xl border border-purple-200 bg-purple-50/70 p-3.5 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-purple-900 uppercase tracking-wider text-[0.6875rem]">
                        Refund {ticket.booking.refund.refundNumber}
                      </span>
                      <span className="rounded bg-purple-200 px-1.5 py-0.2 text-[0.625rem] font-bold text-purple-900 uppercase">
                        {ticket.booking.refund.status}
                      </span>
                      <span className="text-purple-700 font-price font-medium">
                        · Disbursed: ₹{ticket.booking.refund.amount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <p className="text-purple-950/75 text-[0.75rem]">
                      Speed: {ticket.booking.refund.speed === "optimum" ? "⚡ Instant Payout" : "Standard Banking"} ·
                      Bank reference: <strong className="font-mono text-ink">{ticket.booking.refund.arn || "Not issued yet"}</strong>
                    </p>
                  </div>
                  {ticket.booking.refund.arn && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ticket.booking?.refund?.arn || "");
                        setCopiedKey("arn");
                        setActionMsg("Bank reference copied");
                        toast.success("Bank reference copied", { description: ticket.booking?.refund?.arn || "" });
                        setTimeout(() => {
                          setActionMsg(null);
                          setCopiedKey((c) => (c === "arn" ? null : c));
                        }, 1800);
                      }}
                      className={`rounded-full border px-3 py-1 text-[0.6875rem] font-semibold transition-colors cursor-pointer ${
                        copiedKey === "arn"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-purple-300 bg-white text-purple-900 hover:bg-purple-100/50"
                      }`}
                    >
                      {copiedKey === "arn" ? "Copied" : "Copy bank reference"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Conversation Message Stream (Chat View) ────────────────── */}
        <div className="overflow-hidden rounded-3xl border border-paper-line bg-paper-0 shadow-xs flex flex-col min-h-[420px]">
          {/* Messages Area */}
          <div className="flex-1 p-5 sm:p-7 space-y-4 overflow-y-auto max-h-[580px]">
            {ticket.messages.map((m) => {
              if (m.senderRole === "SYSTEM") {
                return (
                  <div key={m.id} className="flex justify-center my-3">
                    <span className="rounded-full bg-paper-100 border border-paper-line px-3.5 py-1 text-[0.6875rem] font-medium text-ink-muted uppercase tracking-wider">
                      {m.message} · {formatTime(m.createdAt)}
                    </span>
                  </div>
                );
              }

              const isCustomer = m.senderRole === "CUSTOMER";

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isCustomer ? "items-end" : "items-start"}`}
                >
                  <div className="flex items-center gap-2 mb-1 text-[0.75rem] text-ink-muted">
                    <span className="font-medium text-ink">
                      {isCustomer ? `${m.senderName} (You)` : m.senderName}
                    </span>
                    {!isCustomer && (
                      <span className="rounded bg-brass/10 border border-brass/20 px-1.5 py-0.2 text-[0.625rem] font-semibold text-brass uppercase">
                        Team
                      </span>
                    )}
                    <span>·</span>
                    <span>{formatTime(m.createdAt)}</span>
                  </div>

                  <div
                    className={`max-w-xl rounded-3xl p-4 text-[0.9375rem] leading-relaxed shadow-2xs whitespace-pre-wrap ${
                      isCustomer
                        ? "bg-white border border-paper-line text-ink rounded-tr-none"
                        : "bg-night-900 border border-night-line text-ivory rounded-tl-none"
                    }`}
                  >
                    {m.message}
                  </div>
                </div>
              );
            })}
            <div ref={chatBottomRef} />
          </div>

          {/* Action Notification */}
          {actionMsg && (
            <div role="alert" className="border-t border-paper-line bg-paper-50 px-5 py-2 text-[0.8125rem] text-crimson">
              {actionMsg}
            </div>
          )}

          {/* Input Box or Closed Notice */}
          <div className="border-t border-paper-line p-4 sm:p-5 bg-paper-50/50">
            {isClosed ? (
              <div className="rounded-2xl border border-paper-line bg-paper-100 p-4 text-center text-[0.875rem] text-ink-muted">
                This ticket was closed on {ticket.closedAt ? formatTime(ticket.closedAt) : "record"}.
                {ticket.resolutionNotes && (
                  <p className="mt-1 font-medium text-ink">
                    Resolution: {ticket.resolutionNotes}
                  </p>
                )}
                <p className="mt-2 text-[0.8125rem]">
                  Need further help?{" "}
                  <Link href="/support" className="text-brass hover:underline">
                    Raise a new ticket
                  </Link>
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendReply} className="grid gap-3">
                {!replyText.trim() && (
                  <div className="flex flex-wrap gap-1.5" aria-label="Quick reply suggestions">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => setReplyText(qr)}
                        className="rounded-full border border-paper-line bg-white px-3 py-1 text-xs text-ink-soft hover:border-ink/40 hover:text-ink transition-colors cursor-pointer"
                      >
                        + {qr}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  rows={3}
                  required
                  placeholder="Write a reply…"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full resize-none rounded-3xl border border-paper-line bg-white p-4 text-[0.9375rem] leading-relaxed text-ink focus:border-ink focus:outline-none"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply(e);
                    }
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[0.75rem] text-ink-muted">
                    Press <kbd className="font-mono bg-paper-200 px-1 rounded">Enter</kbd> to send, <kbd className="font-mono bg-paper-200 px-1 rounded">Shift+Enter</kbd> for new line.
                  </p>
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="btn btn-primary-paper !min-h-10 !px-5"
                  >
                    {sending ? "Sending…" : "Send Reply →"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Hotline note: only once the team's real number is set. */}
        {SUPPORT_PHONE && (
          <p className="text-center text-[0.8125rem] text-ink-muted">
            Travelling today and it can&apos;t wait? Call <a href={`tel:${SUPPORT_PHONE.e164}`} className="tnum font-semibold text-ink underline underline-offset-2">{SUPPORT_PHONE.display}</a> and quote <strong className="text-ink">{ticket.ticketNumber}</strong>.
          </p>
        )}
      </div>

      <Modal
        isOpen={closeModalOpen}
        onClose={() => !closing && setCloseModalOpen(false)}
        size="sm"
        busy={closing}
        labelledBy="resolve-ticket-title"
        header={
          <h2 id="resolve-ticket-title" className="t-title text-ink">
            Mark ticket as resolved?
          </h2>
        }
        footer={
          <ModalFooter layout="split">
            <button
              type="button"
              disabled={closing}
              onClick={() => setCloseModalOpen(false)}
              className="h-11 rounded-full border border-paper-line bg-paper-0 px-4 t-label text-ink-soft hover:bg-paper-100 transition-colors cursor-pointer"
            >
              Keep open
            </button>
            <button
              type="button"
              disabled={closing}
              onClick={handleCloseTicket}
              className="h-11 rounded-full bg-ink px-4 t-label text-ivory hover:bg-ink-soft transition-colors cursor-pointer disabled:opacity-50"
            >
              {closing ? "Closing…" : "Confirm & Close"}
            </button>
          </ModalFooter>
        }
      >
        <p className="t-body-sm text-ink-soft">
          Closing ticket <strong className="font-mono text-ink">{ticket.ticketNumber}</strong> marks your inquiry as resolved. If anything new comes up, you can raise a follow-up ticket anytime.
        </p>
      </Modal>
    </div>
  );
}
