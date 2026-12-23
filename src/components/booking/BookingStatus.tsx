"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/brand/Logo";
import { toast } from "sonner";
import { isReservation } from "@/lib/payments-mode";

interface Booking {
  bookingNumber: string;
  status: string;
  travellers: number;
  leadName: string;
  leadEmail: string;
  totalAmount: number;
  expiresAt: string | null;
  confirmedAt: string | null;
  package: { slug: string; name: string; type: string; durationDays: number; durationNights: number };
  payments?: { status: string; amount: number }[];
}

const STATUS_WORDS: Record<string, string> = {
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  PENDING: "Waiting for payment",
  PAYMENT_INITIATED: "Payment in progress",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
  REFUNDED: "Refunded",
  REFUND_PENDING: "Refund on its way",
};
const PAID = new Set(["CAPTURED", "PARTIAL_REFUND", "REFUNDED"]);

const POLL_MS = 3000;
const POLL_FOR = 60_000; // the webhook can lag the client by a few seconds

/**
 * Where you land after paying. It asks the server what actually happened
 * (never the browser), and keeps asking for up to a minute while the payment
 * gateway's own confirmation catches up — so a slow webhook shows "confirming",
 * not a false failure.
 */
export function BookingStatus() {
  const n = useSearchParams().get("n") ?? "";
  const [booking, setBooking] = useState<Booking | null>(null);
  const [err, setErr] = useState<ApiError | null>(null);
  const [waited, setWaited] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!n) return;
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(`onex.bk.${n}`);
    } catch {
      /* ignore */
    }
    const headers = token ? { "x-booking-token": token } : undefined;
    let stop = false;
    const started = Date.now();

    async function load() {
      try {
        const b = await api<Booking>(`/api/bookings/${encodeURIComponent(n)}`, { headers });
        if (stop) return;
        setBooking(b);
        setErr(null);
        const settled = ["CONFIRMED", "CANCELLED", "EXPIRED", "REFUNDED", "COMPLETED"].includes(b.status) || isReservation(b);
        const elapsed = Date.now() - started;
        setWaited(elapsed);
        if (!settled && elapsed < POLL_FOR) setTimeout(load, POLL_MS);
      } catch (e) {
        if (!stop) setErr(e instanceof ApiError ? e : new ApiError("Something went wrong.", 0));
      }
    }
    load();
    return () => {
      stop = true;
    };
  }, [n]);

  if (!n) {
    return <Notice title="No booking selected" body="Open this page from your confirmation, or contact us with your booking number." />;
  }
  if (err && !booking) {
    return err.status === 401 || err.status === 403 ? (
      <Notice
        title="We can only show this on the device you booked from"
        body={`Booking ${n} is safe. For privacy, its details open on the device and browser you reserved it from. If you need anything, send us the booking number.`}
        action={{ href: "/enquire/", label: "Contact us" }}
      />
    ) : (
      <Notice title="We couldn't load this booking" body={err.message} />
    );
  }
  if (!booking) return <p className="text-ink-muted" role="status">Checking your booking…</p>;

  const confirmed = booking.status === "CONFIRMED" || booking.status === "COMPLETED";
  const pending = ["PENDING", "PAYMENT_INITIATED"].includes(booking.status);
  const reserved = isReservation(booking);
  const paid = (booking.payments ?? []).filter((p) => PAID.has(p.status)).reduce((s, p) => s + p.amount, 0);
  const stillWaiting = pending && !reserved && waited < POLL_FOR;

  return (
    <div className="grid gap-10">
      <div className="grid gap-5">
        {confirmed ? (
          <>
            <Icon name="check" size={28} className="text-ok-paper" />
            <h1 className="t-display-m">You&rsquo;re <em className="font-normal italic">booked.</em></h1>
            <p className="measure text-[1.0625rem] text-ink-muted">
              Payment verified. A confirmation will follow on the email and phone you gave us, with pickup details closer to the date.
            </p>
          </>
        ) : reserved ? (
          <>
            <Icon name="check" size={28} className="text-ok-paper" />
            <h1 className="t-display-m">Your seats are <em className="font-normal italic">reserved.</em></h1>
            <p className="measure text-[1.0625rem] text-ink-muted">
              Nothing has been charged. Our team will be in touch on the email and phone you gave us to confirm your seats and take payment.
            </p>
          </>
        ) : stillWaiting ? (
          <>
            <h1 className="t-display-m">Confirming <em className="font-normal italic">your payment…</em></h1>
            <p className="measure text-ink-muted" role="status">This usually takes a few seconds. Please don&rsquo;t close this page.</p>
            <div className="grid gap-2 sm:grid-cols-3 rounded-3xl border border-paper-line bg-paper-0 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-ok-paper">
                <span className="h-2 w-2 rounded-full bg-ok-paper" />
                <span>Payment received</span>
              </div>
              <div className="flex items-center gap-2 font-semibold text-brass">
                <span className="h-2 w-2 rounded-full bg-brass animate-pulse" />
                <span>Checking it with your bank</span>
              </div>
              <div className="flex items-center gap-2 text-ink-muted">
                <span className="h-2 w-2 rounded-full bg-paper-line" />
                <span>Confirming your seats</span>
              </div>
            </div>
          </>
        ) : pending ? (
          <>
            <h1 className="t-display-m">Payment <em className="font-normal italic">not completed.</em></h1>
            <p className="measure text-ink-muted">
              If money left your account, it will be matched to this booking automatically and this page will update. Otherwise your seats stay held until the timer runs out;
              you can go back and pay again.
            </p>
            <Link href={`/book/${booking.package.slug.split("--")[0]}/`} className="btn btn-primary-paper justify-self-start">Try payment again</Link>
          </>
        ) : (
          <>
            <h1 className="t-display-m">This booking is <em className="font-normal italic">{booking.status.toLowerCase().replace(/_/g, " ")}.</em></h1>
            <p className="measure text-ink-muted">If that surprises you, contact us with the booking number below.</p>
          </>
        )}
      </div>

      <dl className="grid gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6 text-[0.9375rem] sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2 pb-3 mb-1 border-b border-paper-line flex items-center justify-between">
          <Logo tone="paper" size="sm" asLink={false} />
          <span className="t-meta text-brass">{reserved ? "Reservation" : "Verified Booking"}</span>
        </div>
        <Row
          k="Booking number"
          v={
            <div className="flex items-center gap-2">
              <span className="tnum font-[family-name:var(--font-mono)] font-semibold">{booking.bookingNumber}</span>
              <button
                type="button"
                onClick={() => {
                  if (navigator?.clipboard) {
                    navigator.clipboard.writeText(booking.bookingNumber);
                    setCopied(true);
                    toast.success("Booking reference copied", { description: booking.bookingNumber });
                    setTimeout(() => setCopied(false), 1800);
                  }
                }}
                className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors cursor-pointer ${
                  copied
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                    : "border-paper-line text-ink-muted hover:text-ink hover:border-paper-line-dark"
                }`}
                title="Copy booking number"
              >
                {copied ? "✓ Copied" : "Copy"}
              </button>
            </div>
          }
        />
        <Row k="Trip" v={booking.package.name} />
        <Row k="Lead traveller" v={booking.leadName} />
        <Row k="Travellers" v={String(booking.travellers)} />
        <Row k="Total" v={<span className="font-price font-semibold">{rupees(booking.totalAmount)}</span>} />
        {paid > 0 && <Row k="Paid" v={<span className="font-price font-semibold">{rupees(paid)}</span>} />}
        {paid > 0 && paid < booking.totalAmount && (
          <Row k="Balance, due 21 days before departure" v={<span className="font-price font-semibold">{rupees(booking.totalAmount - paid)}</span>} />
        )}
        <Row k="Status" v={reserved ? "Reserved, payment due" : (STATUS_WORDS[booking.status] ?? booking.status.toLowerCase().replace(/_/g, " "))} />
      </dl>

      {confirmed && <PassportsNeeded bookingNumber={booking.bookingNumber} />}

      <div className="flex flex-wrap gap-3">
        {/* The trip's own page in the account: invoice, travellers, cancel requests. It asks the guest to sign in if they aren't. */}
        <Link href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/`} className="btn btn-primary-paper">
          View booking
        </Link>
        <Link href={`/support?booking=${encodeURIComponent(booking.bookingNumber)}&from=booking`} className="btn btn-ghost-paper">
          Message the team
        </Link>
        <button
          type="button"
          onClick={() => {
            const shareText = `Booked ${booking.package.name} (${booking.package.durationDays}D/${booking.package.durationNights}N) with One X Destiny · Ref ${booking.bookingNumber}`;
            if (navigator.share) {
              navigator.share({ title: booking.package.name, text: shareText, url: window.location.href }).catch(() => null);
            } else if (navigator.clipboard) {
              navigator.clipboard.writeText(window.location.href);
              toast.success("Booking link copied");
            }
          }}
          className="btn btn-ghost-paper cursor-pointer"
        >
          Share Trip Pass
        </button>
        <Link href="/destinations/" className="btn btn-ghost-paper">Keep exploring</Link>
      </div>
    </div>
  );
}

/**
 * Trips abroad need everyone's passport. Say so right where the booking is
 * confirmed, with the way in, instead of leaving it to an email.
 */
function PassportsNeeded({ bookingNumber }: { bookingNumber: string }) {
  const [needed, setNeeded] = useState<{ url: string; sent: number; travellers: number; passport: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(`onex.bk.${bookingNumber}`);
    } catch {
      /* ignore */
    }
    api<{ needed: typeof needed }>(`/api/documents/mine?booking=${encodeURIComponent(bookingNumber)}`, { headers: token ? { "x-booking-token": token } : undefined })
      .then((r) => live && setNeeded(r.needed))
      .catch(() => undefined); // the trip page and the email still carry the link
    return () => {
      live = false;
    };
  }, [bookingNumber]);
  if (!needed || needed.sent >= needed.travellers) return null;
  const what = needed.passport ? "passport" : "ID";
  return (
    <div className="grid gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-ink">{needed.passport ? "Next: everyone's passport" : "Next: an ID for each traveller"}</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {needed.passport ? "This trip leaves India, so we need each traveller's passport to book flights and stays." : "We need an ID for each traveller to arrange stays and permits."}{" "}
          It takes about two minutes a person, and you can finish it later from your booking. {needed.sent > 0 ? `${needed.sent} of ${needed.travellers} sent so far.` : ""}
        </p>
      </div>
      <a href={needed.url} className="btn btn-crimson justify-self-start">
        Add {needed.travellers > 1 ? `${what}s` : what}
      </a>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="t-meta text-ink-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Notice({ title, body, action }: { title: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div className="grid max-w-2xl gap-5">
      <h1 className="t-display-m">{title}</h1>
      <p className="text-ink-muted">{body}</p>
      {action ? <Link href={action.href} className="btn btn-primary-paper justify-self-start">{action.label}</Link> : null}
    </div>
  );
}
