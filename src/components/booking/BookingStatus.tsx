"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError, api, guestMessage } from "@/lib/client-api";
import { rupees } from "@/lib/format";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { allTrips, tripPath } from "@/data/queries";
import { countWord, dateSpan } from "@/lib/leave";
import { tripView, type TripDocs, type TripTone, type TripView } from "@/lib/trip-stage";
import { TripHero } from "@/components/account/trip/TripHero";
import { TripSteps } from "@/components/account/trip/TripSteps";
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
  const [attempt, setAttempt] = useState(0);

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
        if (stop) return;
        const failure = e instanceof ApiError ? e : new ApiError("We couldn't reach the server. Check your connection and try again.", 0, "NETWORK");
        setErr(failure);
        // A dropped connection mid-check shouldn't freeze "Confirming your payment": keep asking while the window lasts.
        const transient = failure.status === 0 || failure.status === 408 || failure.status >= 500;
        if (transient && Date.now() - started < POLL_FOR) setTimeout(load, POLL_MS);
      }
    }
    load();
    return () => {
      stop = true;
    };
  }, [n, attempt]);

  if (!n) {
    return <Notice title="Which booking is this?" body="Open this page from your confirmation, or send us your booking number." action={{ href: "/account/trips/", label: "See your trips" }} />;
  }
  if (err && !booking) {
    return err.status === 401 || err.status === 403 ? (
      <Notice
        title="Sign in to see this booking."
        body={`Booking ${n} is safe. For privacy, its details open in the account you booked with, or on the device and browser you reserved it from. If you need anything, send us the booking number.`}
        action={{ href: "/account/trips/", label: "Sign in" }}
      />
    ) : (
      <Notice title="We couldn’t load this booking." body={guestMessage(err, "Check your connection and try again.")} retry={() => { setErr(null); setAttempt((a) => a + 1); }} />
    );
  }
  if (!booking) return <BookingSkeleton />;
  return <Landed booking={booking} waited={waited} />;
}

const pill = "inline-flex min-h-12 items-center justify-center rounded-full px-6 text-base font-semibold transition-colors";
const primary = `${pill} bg-crimson text-white hover:bg-crimson-deep`;

function Landed({ booking, waited }: { booking: Booking; waited: number }) {
  const confirmed = booking.status === "CONFIRMED" || booking.status === "COMPLETED";
  const pending = ["PENDING", "PAYMENT_INITIATED"].includes(booking.status);
  const reserved = isReservation(booking);
  const paid = (booking.payments ?? []).filter((p) => PAID.has(p.status)).reduce((s, p) => s + p.amount, 0);
  const stillWaiting = pending && !reserved && waited < POLL_FOR;
  const balance = paid > 0 && paid < booking.totalAmount ? booking.totalAmount - paid : 0;
  const docs = useDocsNeeded(booking.bookingNumber, confirmed);

  const { trip, departure, origin } = tripOf(booking);
  const tripName = trip?.name ?? booking.package.name.split(" · ")[0];
  const place = tripName.split(":")[0].trim();
  const account = `/account/trips/${encodeURIComponent(booking.bookingNumber)}/`;
  const dates = departure ? dateSpan(departure.start, departure.end) : "";
  const party = booking.travellers === 1 ? "for one" : `for ${countWord(booking.travellers).toLowerCase()}`;

  const says: { tone: TripTone; title: string; lead: string } = confirmed
    ? { tone: "sage", title: `You\u2019re going to ${place}.`, lead: `${dates ? `${dates}, ${party}. ` : ""}Your seats are confirmed.` }
    : reserved
      ? { tone: "honey", title: "Your seats are reserved.", lead: "Nothing has been charged. Our team will be in touch on the email and phone you gave us to confirm your seats and take payment." }
      : stillWaiting
        ? { tone: "sky", title: "Confirming your payment.", lead: "This usually takes a few seconds. Please keep this page open." }
        : pending
          ? { tone: "rose", title: "The payment didn\u2019t finish.", lead: "If money left your account, it\u2019s matched to this booking by itself and this page updates. Otherwise your seats stay held until the timer runs out." }
          : { tone: "cream", title: `This booking is ${(STATUS_WORDS[booking.status] ?? booking.status.replace(/_/g, " ")).toLowerCase()}.`, lead: "If that surprises you, message us with the booking number." };
  const view: TripView = {
    stage: confirmed || pending ? "set" : "closed",
    eyebrow: confirmed ? "Booked" : dates || tripName,
    steps: [],
    day: null,
    now: null,
    next: null,
    ...says,
  };

  // The same list the booked trip keeps, so what they read here is what they find there.
  const steps =
    confirmed && docs !== undefined
      ? tripView({
          booking: { status: "CONFIRMED", travellers: booking.travellers, totalAmount: booking.totalAmount, paidAmount: paid, refundedAmount: 0, pendingRefundAmount: 0, confirmedAt: booking.confirmedAt, createdAt: booking.confirmedAt ?? new Date().toISOString(), expiresAt: null, names: [booking.leadName] },
          trip,
          departure,
          origin,
          docs,
        }).steps
      : [];
  const owed = docs && docs.fromGuest < docs.travellers ? docs : null;

  const share = () => {
    const url = trip ? `${window.location.origin}${tripPath(trip)}` : window.location.origin;
    const text = `I'm going to ${place}${dates ? `, ${dates}` : ""}, with One X Destiny.`;
    if (navigator.share) {
      // Closing the share sheet rejects too; that's the guest's choice, not an error.
      navigator.share({ title: tripName, text, url }).catch(() => null);
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(`${text} ${url}`)
        .then(() => toast.success("Copied, ready to paste", { description: url }))
        .catch(() => toast.error("Couldn't copy", { description: `Share this link instead: ${url}` }));
    } else {
      toast.info("Share this link", { description: url });
    }
  };

  return (
    <article className="grid gap-9 lg:gap-12">
      <TripHero view={view} place={trip?.destination ?? null} refund={booking.status === "REFUNDED" || booking.status === "REFUND_PENDING"}>
        {owed ? (
          <DocumentsLink href={owed.url} className={primary} label={owed.passport ? "Add documents" : "Add ID"} />
        ) : confirmed || reserved ? (
          <Link href={account} className={primary}>See your booking</Link>
        ) : pending && !stillWaiting ? (
          <Link href={`/book/${booking.package.slug.split("--")[0]}/`} className={primary}>Try the payment again</Link>
        ) : stillWaiting ? (
          <span role="status" aria-label="Checking with your bank" className="h-1.5 w-40 overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full w-1/2 animate-pulse rounded-full bg-crimson motion-reduce:animate-none" />
          </span>
        ) : null}
      </TripHero>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        {confirmed ? (
          <section aria-labelledby="next-h" className="min-w-0">
            <h2 id="next-h" className="h-block">What happens next</h2>
            {owed ? (
              <p className="-mt-2 mb-5 max-w-[56ch] text-base leading-snug text-ink-soft">
                {owed.visa ? "This trip needs a passport and a visa for each of you." : owed.passport ? "This trip needs a passport for each of you." : "We need an ID for each of you, for the stays and permits."} It takes about two minutes a person, and you can do it later from your booking.
              </p>
            ) : null}
            {docs === undefined ? <StepsSkeleton /> : <TripSteps steps={steps} />}
          </section>
        ) : (
          <section aria-labelledby="trip-h" className="min-w-0">
            <h2 id="trip-h" className="h-block">{tripName}</h2>
            <p className="text-base text-ink-soft">{dates ? `${dates}, ${party}.` : `${booking.package.durationDays} days, ${party}.`}</p>
          </section>
        )}

        <section aria-labelledby="facts-h" className="min-w-0">
          <h2 id="facts-h" className="h-block">Your booking</h2>
          <dl className="grid gap-4 text-[0.9375rem]">
            <Fact label="Booking number">
              <CopyNumber value={booking.bookingNumber} />
            </Fact>
            <Fact label="Booked by">{booking.leadName}</Fact>
            <Fact label="Total, taxes included">
              <span className="tnum">{rupees(booking.totalAmount)}</span>
              {paid > 0 ? <span className="tnum block text-sm font-normal text-ink-muted">{rupees(paid)} paid</span> : null}
              {balance > 0 ? <span className="tnum block text-sm font-normal text-ink-muted">{rupees(balance)} to pay, due 21 days before you leave</span> : null}
            </Fact>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {owed ? <Link href={account} className="btn btn-ghost-paper">See your booking</Link> : null}
            {confirmed ? <Link href={`${account}invoice/`} className="btn btn-ghost-paper">Invoice</Link> : null}
            {confirmed || reserved ? <button type="button" onClick={share} className="btn btn-ghost-paper cursor-pointer">Share the trip</button> : null}
            <Link href={`/support?booking=${encodeURIComponent(booking.bookingNumber)}&from=booking`} className="btn btn-ghost-paper">Get help</Link>
          </div>
          <Link href="/policies/cancellation/" className="mt-4 inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-crimson underline-offset-4 hover:underline">
            Changing or cancelling
          </Link>
        </section>
      </div>
    </article>
  );
}

function tripOf(b: Booking) {
  const [slug, departureId, origin] = b.package.slug.split("--");
  const trip = allTrips().find((t) => t.slug === slug);
  return { trip, departure: trip?.departures.find((d) => d.id === departureId), origin };
}

/** What each traveller still has to send. null when nothing is needed; undefined while we ask. */
function useDocsNeeded(bookingNumber: string, on: boolean): TripDocs | null | undefined {
  const [needed, setNeeded] = useState<TripDocs | null | undefined>(undefined);
  useEffect(() => {
    if (!on) return;
    let live = true;
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(`onex.bk.${bookingNumber}`);
    } catch {
      /* ignore */
    }
    api<{ needed: TripDocs | null }>(`/api/documents/mine?booking=${encodeURIComponent(bookingNumber)}`, { headers: token ? { "x-booking-token": token } : undefined })
      .then((r) => live && setNeeded(r.needed))
      .catch(() => live && setNeeded(null)); // the trip page and the email still carry the link
    return () => {
      live = false;
    };
  }, [bookingNumber, on]);
  return on ? needed : null;
}

function CopyNumber({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    if (!navigator.clipboard?.writeText) return void toast.info("Your booking number", { description: value });
    navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => toast.error("Couldn't copy. Select the number instead."));
  };
  return (
    <button type="button" onClick={copy} aria-label={copied ? "Booking number copied" : `Copy booking number ${value}`} className="-my-1.5 inline-flex min-h-11 cursor-pointer items-center gap-2 text-left">
      {value}
      <HouseIcon name={copied ? "check" : "copy"} size={16} className={copied ? "text-ok-paper" : "text-ink-muted"} />
    </button>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words font-semibold leading-snug text-ink">{children}</dd>
    </div>
  );
}

const bar = "block rounded-full bg-paper-100";

function StepsSkeleton() {
  return (
    <div role="status" aria-label="Checking what this trip needs" className="grid animate-pulse gap-6 motion-reduce:animate-none">
      {[60, 45, 70].map((w) => (
        <span key={w} className="flex items-center gap-3.5">
          <span className="h-6 w-6 flex-none rounded-full bg-paper-100" />
          <span className={`${bar} h-5`} style={{ width: `${w}%` }} />
        </span>
      ))}
    </div>
  );
}

/** Holds the page's shape while we ask the server what happened. */
export function BookingSkeleton() {
  return (
    <div role="status" aria-label="Checking your booking" className="grid animate-pulse gap-9 motion-reduce:animate-none">
      <div className="oxd-block -mx-4 -mt-6 h-[27rem] bg-paper-100 lg:mx-0 lg:mt-0 lg:h-[340px]" />
      <div className="grid max-w-md gap-5">
        {[48, 80, 66].map((w) => (
          <span key={w} className={`${bar} h-5`} style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

function Notice({ title, body, action, retry }: { title: string; body: string; action?: { href: string; label: string }; retry?: () => void }) {
  return (
    <div role={retry ? "alert" : undefined} className="grid max-w-2xl justify-items-start gap-4 py-8 lg:py-16">
      <h1 className="text-[clamp(1.75rem,7.8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.032em] text-ink text-balance">{title}</h1>
      <p className="text-base leading-snug text-ink-soft lg:text-lg">{body}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {retry ? <button type="button" onClick={retry} className="btn btn-crimson">Try again</button> : null}
        {action ? <Link href={action.href} className={retry ? "btn btn-ghost-paper" : "btn btn-crimson"}>{action.label}</Link> : null}
        {retry && !action ? <Link href="/account/trips/" className="btn btn-ghost-paper">See your trips</Link> : null}
      </div>
    </div>
  );
}
