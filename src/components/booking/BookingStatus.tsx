"use client";

import { SettingOffBird } from "@/components/art/SettingOffBird";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import { originName } from "@/data/origins";
import { allTrips, tripPath } from "@/data/queries";
import type { OriginCity } from "@/data/types";
import { dateRangeTitle, year } from "@/lib/format";
import { toast } from "sonner";
import { isReservation } from "@/lib/payments-mode";
import { DocumentsLink } from "@/components/documents/DocumentsLink";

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

  const { trip, departure, origin } = tripOf(booking);
  const tripName = trip?.name ?? booking.package.name.split(" · ")[0];
  const balance = paid > 0 && paid < booking.totalAmount ? booking.totalAmount - paid : 0;
  const success = confirmed || reserved;

  const chip = confirmed
    ? { tone: "ok" as const, text: "Confirmed" }
    : reserved
      ? { tone: "warn" as const, text: "Reserved, payment due" }
      : stillWaiting
        ? { tone: "warn" as const, text: "Confirming payment" }
        : pending
          ? { tone: "warn" as const, text: "Payment not completed" }
          : { tone: "off" as const, text: STATUS_WORDS[booking.status] ?? booking.status.toLowerCase().replace(/_/g, " ") };

  const share = () => {
    const text = `I'm going on ${tripName}${departure ? `, ${dateRangeTitle(departure.start, departure.end)} ${year(departure.start)}` : ""}, with One X Destiny.`;
    if (navigator.share) {
      navigator.share({ title: tripName, text, url: trip ? `${window.location.origin}${tripPath(trip)}` : window.location.origin }).catch(() => null);
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(`${text} ${trip ? `${window.location.origin}${tripPath(trip)}` : ""}`.trim());
      toast.success("Copied, ready to paste");
    }
  };

  const copyNumber = () => {
    navigator.clipboard
      ?.writeText(booking.bookingNumber)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => toast.error("Couldn't copy. Select the number instead."));
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,360px)] lg:gap-x-10 lg:gap-y-8">
      {/* 1. What happened, in one line */}
      <header className="grid justify-items-start gap-3 lg:col-start-1">
        {confirmed ? <SettingOffBird className="mx-auto mb-1 max-w-[240px] justify-self-center sm:max-w-[280px]" /> : null}
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${CHIP[chip.tone]}`}>
          {success ? <HouseIcon name="checkCircle" size={16} /> : null}
          {chip.text}
        </span>
        <h1 className="t-display-m">
          {confirmed ? (
            <>You&rsquo;re <em className="font-normal italic">booked.</em></>
          ) : reserved ? (
            <>Your seats are <em className="font-normal italic">reserved.</em></>
          ) : stillWaiting ? (
            <>Confirming <em className="font-normal italic">your payment</em></>
          ) : pending ? (
            <>Payment <em className="font-normal italic">not completed.</em></>
          ) : (
            <>This booking is <em className="font-normal italic">{chip.text.toLowerCase()}.</em></>
          )}
        </h1>
        <p className="measure text-ink-soft" role={stillWaiting ? "status" : undefined}>
          {confirmed
            ? "Your seats are confirmed. Everything for this trip, from the invoice to travellers and changes, is in your booking."
            : reserved
              ? "Nothing has been charged. Our team will be in touch on the email and phone you gave us to confirm your seats and take payment."
              : stillWaiting
                ? "This usually takes a few seconds. Please keep this page open."
                : pending
                  ? "If money left your account, it's matched to this booking by itself and this page updates. Otherwise your seats stay held until the timer runs out."
                  : "If that surprises you, message us with the booking number."}
        </p>
        {stillWaiting && (
          <ol className="grid w-full gap-2 rounded-2xl border border-paper-line bg-paper-0 p-4 text-sm sm:grid-cols-3">
            <li className="flex items-center gap-2 font-semibold text-ok-paper"><span className="h-2 w-2 rounded-full bg-ok-paper" />Payment received</li>
            <li className="flex items-center gap-2 font-semibold text-brass"><span className="h-2 w-2 animate-pulse rounded-full bg-brass motion-reduce:animate-none" />Checking it with your bank</li>
            <li className="flex items-center gap-2 text-ink-muted"><span className="h-2 w-2 rounded-full bg-paper-line" />Confirming your seats</li>
          </ol>
        )}
        {pending && !stillWaiting && !reserved && (
          <Link href={`/book/${booking.package.slug.split("--")[0]}/`} className="btn btn-primary-paper">Try payment again</Link>
        )}
      </header>

      {/* 2. The trip itself: the thing they'll look for first */}
      <section aria-label="Your trip" className="overflow-hidden rounded-3xl border border-paper-line bg-paper-0 lg:col-start-1">
        {trip ? (
          <div className="relative aspect-[16/9] bg-paper-100 sm:aspect-[5/2] lg:aspect-[2/1]">
            <Scene destination={getDestination(trip.destination)} decorative priority sizes="(min-width: 1024px) 600px, 100vw" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        ) : null}
        <div className="grid gap-1 p-5 sm:p-6">
          <h2 className="font-[family-name:var(--font-display)] text-[1.5rem] font-medium leading-tight text-ink sm:text-[1.75rem]">{tripName}</h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-soft">
            {departure ? (
              <span className="inline-flex items-center gap-1.5">
                <HouseIcon name="calendar" size={18} className="text-ink-muted" />
                {dateRangeTitle(departure.start, departure.end)} {year(departure.start)} · {booking.package.durationDays} days
              </span>
            ) : null}
            {trip && trip.transit !== null && origin ? (
              <span className="inline-flex items-center gap-1.5">
                <HouseIcon name="pin" size={18} className="text-ink-muted" />
                From {originName(origin as OriginCity)}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <HouseIcon name="customers" size={18} className="text-ink-muted" />
              {booking.travellers} {booking.travellers === 1 ? "traveller" : "travellers"}
            </span>
          </p>
        </div>
      </section>

      {/* 3. The booking: reference, money, and the way in. On wide screens it sits alongside. */}
      <aside className="grid content-start gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-3 lg:row-start-1">
        <div className="rounded-3xl border border-paper-line bg-paper-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="t-meta text-ink-muted">Booking number</p>
              <p className="tnum mt-1 break-all font-[family-name:var(--font-mono)] text-lg font-semibold text-ink">{booking.bookingNumber}</p>
            </div>
            <button
              type="button"
              onClick={copyNumber}
              aria-label={copied ? "Booking number copied" : "Copy booking number"}
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-paper-line text-ink-muted transition-colors hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <HouseIcon name={copied ? "check" : "copy"} size={18} className={copied ? "text-ok-paper" : undefined} />
            </button>
          </div>
          <dl className="mt-4 divide-y divide-paper-line border-t border-paper-line text-[0.9375rem]">
            <Line k="Lead traveller" v={booking.leadName} />
            <Line k="Total" v={<span className="font-price font-semibold">{rupees(booking.totalAmount)}</span>} />
            {paid > 0 && <Line k="Paid" v={<span className="font-price font-semibold text-ok-paper">{rupees(paid)}</span>} />}
            {balance > 0 && <Line k="Balance" v={<span className="font-price font-semibold">{rupees(balance)}</span>} note="Due 21 days before departure" />}
          </dl>
          <div className="mt-5 grid gap-3">
            <Link href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/`} className="btn btn-primary-paper w-full justify-center">
              View booking
            </Link>
            <div className="grid grid-cols-2 gap-3">
              <Link href={`/support?booking=${encodeURIComponent(booking.bookingNumber)}&from=booking`} className="btn btn-ghost-paper w-full justify-center px-3">
                Get help
              </Link>
              <button type="button" onClick={share} className="btn btn-ghost-paper w-full cursor-pointer justify-center px-3">
                Share trip
              </button>
            </div>
          </div>
        </div>
        <Link href="/destinations/" className="justify-self-center text-sm font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          Keep exploring
        </Link>
      </aside>

      {/* 4. What's left to do, only when something is */}
      {confirmed && (
        <section aria-labelledby="next-title" className="grid gap-3 lg:col-start-1">
          <h2 id="next-title" className="text-lg font-semibold text-ink">What happens next</h2>
          <PassportsNeeded bookingNumber={booking.bookingNumber} />
          <ul className="divide-y divide-paper-line rounded-3xl border border-paper-line bg-paper-0">
            <NextStep icon="route" title="Pickup details" text="Sent closer to the date, with where and when to meet." />
            <NextStep icon="document" title="Invoice" text="Ready to download from your booking." href={`/account/trips/${encodeURIComponent(booking.bookingNumber)}/invoice/`} action="Open" />
            <NextStep icon="help" title="Changes and cancellations" text="What you get back depends on how close to the trip you cancel." href="/policies/cancellation/" action="Read" />
          </ul>
        </section>
      )}
    </div>
  );
}

const CHIP = {
  ok: "bg-ok-paper/10 text-ok-paper",
  warn: "bg-warn-paper/10 text-warn-paper",
  off: "bg-paper-100 text-ink-muted",
} as const;

function tripOf(b: Booking) {
  const [slug, departureId, origin] = b.package.slug.split("--");
  const trip = allTrips().find((t) => t.slug === slug);
  return { trip, departure: trip?.departures.find((d) => d.id === departureId), origin };
}

function Line({ k, v, note }: { k: string; v: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-ink-muted">
        {k}
        {note ? <span className="block text-xs">{note}</span> : null}
      </dt>
      <dd className="text-right text-ink">{v}</dd>
    </div>
  );
}

function NextStep({ icon, title, text, href, action }: { icon: HouseIconName; title: string; text: string; href?: string; action?: string }) {
  return (
    <li className="flex items-center gap-4 p-4 sm:px-5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper-100 text-ink">
        <HouseIcon name={icon} size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-sm text-ink-muted">{text}</span>
      </span>
      {href && action ? (
        <Link href={href} className="min-h-11 shrink-0 content-center rounded-full px-1 text-sm font-semibold text-ink underline-offset-4 hover:underline">
          {action}
        </Link>
      ) : null}
    </li>
  );
}

/**
 * Trips abroad need everyone's passport. Say so right where the booking is
 * confirmed, with the way in, instead of leaving it to an email.
 */
function PassportsNeeded({ bookingNumber }: { bookingNumber: string }) {
  const [needed, setNeeded] = useState<{ url: string; sent: number; fromGuest: number; travellers: number; passport: boolean; visa: boolean } | null>(null);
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
  if (!needed || needed.fromGuest >= needed.travellers) return null;
  const what = needed.passport ? "passport" : "ID";
  return (
    <div className="grid gap-4 rounded-3xl border border-crimson/25 bg-crimson/5 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
      <div className="min-w-0">
        <h3 className="font-semibold text-ink">{needed.visa ? "Passports and visas" : needed.passport ? "Add everyone's passport" : "Add an ID for each traveller"}</h3>
        <p className="mt-1 text-sm text-ink-soft">
          {needed.visa
            ? "This trip needs each traveller's passport and a visa. The next page shows exactly what's needed and by when."
            : needed.passport
              ? "This trip leaves India, so we need each traveller's passport to book flights and stays."
              : "We need an ID for each traveller to arrange stays and permits."}{" "}
          It takes about two minutes a person, and you can finish it later from your booking. {needed.fromGuest > 0 ? `${needed.fromGuest} of ${needed.travellers} sent so far.` : ""}
        </p>
      </div>
      <DocumentsLink href={needed.url} className="btn btn-crimson justify-self-start" label={needed.visa ? "Start" : `Add ${needed.travellers > 1 ? `${what}s` : what}`} />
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
