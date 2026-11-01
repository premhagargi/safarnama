"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError, api, getReferral } from "@/lib/client-api";
import { dateRange, rupees, year } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";

export interface BookableOrigin {
  city: string;
  cityName: string;
  pricePerPerson: number;
  seatsAvailable: number;
  status: "open" | "confirmed" | "full" | "closed";
  pickup: string;
}
export interface BookableDeparture {
  id: string;
  start: string;
  end: string;
  origins: BookableOrigin[];
}
export interface BookableTrip {
  slug: string;
  name: string;
  type: "tour" | "vacation";
  destinationCity: string;
  days: number;
  nights: number;
  own: boolean;
  departures: BookableDeparture[];
}

interface LivePackage {
  slug: string;
  priceFrom: number;
  seatsLeft: number;
  soldOut: boolean;
}
interface BookingResp {
  bookingNumber: string;
  totalAmount: number;
  expiresAt?: string;
  packageName?: string;
  accessToken: string;
}
interface OrderResp {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  prefill: { name: string; email: string; contact: string };
  notes: Record<string, string>;
}

/* Razorpay's checkout.js attaches itself to window. */
interface RazorpayCtor {
  new (o: Record<string, unknown>): { open(): void; on(ev: string, cb: (r: { error?: { description?: string } }) => void): void };
}
declare global {
  interface Window {
    Razorpay?: RazorpayCtor;
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export const packageSlug = (trip: string, dep: string, origin: string) => `${trip}--${dep}--${origin}`;

/**
 * The whole reservation, on one page: choose a date and city, say who is
 * travelling, pay. Seats are held for 15 minutes from the moment you press
 * Pay. Every number shown is the one the server will charge — live price and
 * seats come from /api/packages, and the total is recomputed server-side.
 */
export function BookingFlow({ trip }: { trip: BookableTrip }) {
  const router = useRouter();
  const params = useSearchParams();

  const choices = useMemo(
    () =>
      trip.departures.flatMap((d) =>
        d.origins.map((o) => ({ key: `${d.id}|${o.city}`, dep: d, o }))
      ),
    [trip]
  );
  const initial = `${params.get("dep") ?? ""}|${params.get("from") ?? ""}`;
  const [sel, setSel] = useState(choices.some((c) => c.key === initial) ? initial : choices[0]?.key ?? "");
  const [travellers, setTravellers] = useState(2);
  const [live, setLive] = useState<Record<string, LivePackage> | null>(null);
  const [liveErr, setLiveErr] = useState(false);
  const [phase, setPhase] = useState<"idle" | "reserving" | "paying" | "waiting">("idle");
  const [error, setError] = useState<string | null>(null);
  const [ref, setRef] = useState("");
  const idem = useRef<{ k: string; v: string } | null>(null);

  useEffect(() => setRef(getReferral() ?? ""), []);

  useEffect(() => {
    let off = false;
    api<LivePackage[]>("/api/packages")
      .then((list) => {
        if (off) return;
        setLive(Object.fromEntries(list.map((p) => [p.slug, p])));
      })
      .catch(() => !off && setLiveErr(true));
    return () => {
      off = true;
    };
  }, []);

  const chosen = choices.find((c) => c.key === sel);
  const slug = chosen ? packageSlug(trip.slug, chosen.dep.id, chosen.o.city) : "";
  const livePkg = live?.[slug];
  // Server is the source of truth when it knows the package; the static figure is the fallback.
  const price = livePkg?.priceFrom ?? chosen?.o.pricePerPerson ?? 0;
  const seats = livePkg ? livePkg.seatsLeft : chosen?.o.seatsAvailable ?? 0;
  const notBookable = live !== null && !livePkg; // database up, but this date isn't seeded
  const soldOut = livePkg ? livePkg.soldOut : chosen ? chosen.o.status === "full" || chosen.o.status === "closed" : false;
  const maxT = Math.max(1, Math.min(20, seats));
  const t = Math.min(travellers, maxT);
  const total = price * t;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!chosen) return;
    setError(null);
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();

    // One idempotency key per (package, party size): a retry reuses the same booking.
    const ikeyBase = `${slug}:${t}`;
    if (!idem.current || idem.current.k !== ikeyBase) idem.current = { k: ikeyBase, v: crypto.randomUUID() };

    try {
      setPhase("reserving");
      const b = await api<BookingResp>("/api/bookings", {
        body: {
          packageSlug: slug,
          travellers: t,
          leadName: get("name"),
          leadEmail: get("email"),
          leadPhone: get("phone"),
          referralCode: get("ref") || undefined,
          idempotencyKey: idem.current.v,
        },
      });
      try {
        sessionStorage.setItem(`onex.bk.${b.bookingNumber}`, b.accessToken);
      } catch {
        /* storage unavailable: the confirmation page will say so */
      }
      const auth = { "x-booking-token": b.accessToken };

      setPhase("paying");
      const order = await api<OrderResp>("/api/payments/create-order", { body: { bookingNumber: b.bookingNumber }, headers: auth });

      if (!(await loadRazorpay()) || !window.Razorpay) {
        throw new ApiError("We couldn't load the payment window. Check your connection and try again; your seats are still held.", 0);
      }
      const rz = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "ONE-X-DESTINY",
        description: b.packageName ?? trip.name,
        order_id: order.orderId,
        prefill: order.prefill,
        notes: order.notes,
        theme: { color: "#8A6D33" },
        modal: {
          ondismiss: () => {
            setPhase("idle");
            setError("Payment wasn't completed. Your seats stay held for 15 minutes; press Pay again to continue.");
          },
        },
        handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setPhase("waiting");
          try {
            await api("/api/payments/verify", {
              body: { ...r, bookingNumber: b.bookingNumber },
              headers: auth,
            });
          } catch {
            /* The webhook is authoritative; the status page confirms it either way. */
          }
          router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
        },
      });
      rz.on("payment.failed", (r) => {
        setPhase("idle");
        setError(r.error?.description ?? "The payment failed. You can try again.");
      });
      rz.open();
    } catch (err) {
      setPhase("idle");
      setError(
        err instanceof ApiError
          ? /gateway not configured/i.test(err.message)
            ? "Online payment isn't switched on yet. Your seats are held for 15 minutes. Send us an enquiry and we'll complete the booking with you."
            : err.message
          : "Something went wrong. Please try again."
      );
    }
  }

  const busy = phase !== "idle";

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <form onSubmit={onSubmit} className="grid gap-12">
        {/* 1 — date and city */}
        <fieldset className="grid gap-4">
          <legend className="t-meta mb-2 text-brass">1 · Date{trip.own ? "" : " and the city you leave from"}</legend>
          <div className="grid gap-px border border-paper-line bg-paper-line" role="radiogroup">
            {choices.map(({ key, dep, o }) => {
              const lp = live?.[packageSlug(trip.slug, dep.id, o.city)];
              const left = lp ? lp.seatsLeft : o.seatsAvailable;
              const full = lp ? lp.soldOut : o.status === "full" || o.status === "closed";
              return (
                <label
                  key={key}
                  className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-4 bg-paper-0 p-4 sm:p-5 ${
                    sel === key ? "outline outline-2 -outline-offset-2 outline-ink" : ""
                  } ${full ? "opacity-55" : ""}`}
                >
                  <input type="radio" name="choice" value={key} checked={sel === key} disabled={full} onChange={() => setSel(key)} className="h-5 w-5 accent-[#16140f]" />
                  <span className="grid gap-0.5">
                    <span className="tnum font-semibold">
                      {dateRange(dep.start, dep.end)} {year(dep.start)}
                    </span>
                    <span className="text-[0.875rem] text-ink-muted">
                      {trip.own ? "Make your own way" : `From ${o.cityName}`} · {full ? "Full" : `${left} seats left`}
                    </span>
                  </span>
                  <span className="tnum text-right font-semibold">{rupees(lp?.priceFrom ?? o.pricePerPerson)}</span>
                </label>
              );
            })}
          </div>
          {liveErr ? <p className="text-[0.8125rem] text-ink-muted">Live availability isn&rsquo;t reachable right now; figures shown are the last published ones and are confirmed when you reserve.</p> : null}
        </fieldset>

        {/* 2 — travellers */}
        <fieldset className="grid gap-4">
          <legend className="t-meta mb-2 text-brass">2 · Travellers</legend>
          <div className="flex items-center gap-5">
            <button type="button" className="btn btn-ghost-paper !min-h-11 !px-0 w-11" aria-label="One fewer traveller" onClick={() => setTravellers(Math.max(1, t - 1))}>−</button>
            <span className="tnum min-w-8 text-center text-[1.5rem] font-semibold" aria-live="polite">{t}</span>
            <button type="button" className="btn btn-ghost-paper !min-h-11 !px-0 w-11" aria-label="One more traveller" onClick={() => setTravellers(Math.min(maxT, t + 1))}>+</button>
            <span className="text-[0.875rem] text-ink-muted">Priced per person, twin share. Want a room to yourself? <Link className="underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>Ask us first.</Link></span>
          </div>
        </fieldset>

        {/* 3 — who */}
        <fieldset className="grid gap-5">
          <legend className="t-meta mb-2 text-brass">3 · Lead traveller</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="field"><label htmlFor="b-name">Full name</label><input id="b-name" name="name" autoComplete="name" required minLength={2} /></div>
            <div className="field"><label htmlFor="b-phone">Phone (with country code)</label><input id="b-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" required /></div>
            <div className="field sm:col-span-2"><label htmlFor="b-email">Email</label><input id="b-email" name="email" type="email" autoComplete="email" required /></div>
            <div className="field sm:col-span-2">
              <label htmlFor="b-ref">Scout code <span className="font-normal normal-case tracking-normal opacity-70">(if a Scout sent you)</span></label>
              <input id="b-ref" name="ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="OXD-…" />
            </div>
          </div>
          <label className="check" htmlFor="b-consent">
            <input id="b-consent" type="checkbox" required />
            <span>
              I have read the <Link className="underline underline-offset-4" href="/policies/cancellation/" target="_blank">cancellation policy</Link> and{" "}
              <Link className="underline underline-offset-4" href="/terms/" target="_blank">terms</Link>.
            </span>
          </label>
        </fieldset>

        {error ? <p role="alert" className="border-l-2 border-terracotta pl-3 text-[0.9375rem]">{error}</p> : null}
        {notBookable ? (
          <p role="status" className="border border-dashed border-paper-line bg-paper-0 p-4 text-[0.9375rem]">
            This date isn&rsquo;t open for online booking yet.{" "}
            <Link className="underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>Send an enquiry</Link> and we&rsquo;ll confirm it with you.
          </p>
        ) : null}

        <div className="grid gap-3">
          {soldOut ? (
            <p role="status" className="border border-dashed border-paper-line bg-paper-0 p-4 text-[0.9375rem]">
              This departure is full. Choose another date above, or{" "}
              <Link className="underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>join the waitlist</Link>.
            </p>
          ) : (
            <button type="submit" disabled={busy || notBookable || !chosen} className="btn btn-primary-paper w-full sm:w-auto sm:justify-self-start">
              {phase === "reserving" ? "Holding your seats…" : phase === "paying" ? "Opening payment…" : phase === "waiting" ? "Confirming…" : `Pay ${rupees(total)}`}
            </button>
          )}
          <p className="flex items-center gap-2 text-[0.8125rem] text-ink-muted">
            <Icon name="lock" size={14} className="text-brass" /> Payments are processed by Razorpay. We never see your card details.
          </p>
        </div>
      </form>

      {/* Summary */}
      <aside aria-label="Your reservation" className="lg:sticky lg:top-28 lg:self-start">
        <div className="grid gap-5 border border-paper-line bg-paper-0 p-6">
          <p className="t-meta text-ink-muted">{trip.type === "tour" ? "Tour" : "Vacation"} · {trip.days} days · {trip.destinationCity}</p>
          <h2 className="t-heading-m">{trip.name}</h2>
          {chosen ? (
            <dl className="grid gap-3 border-t border-paper-line pt-4 text-[0.9375rem]">
              <div className="flex justify-between gap-4"><dt className="text-ink-muted">Dates</dt><dd className="tnum text-right font-semibold">{dateRange(chosen.dep.start, chosen.dep.end)} {year(chosen.dep.start)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-ink-muted">{trip.own ? "Arrival" : "From"}</dt><dd className="text-right">{trip.own ? "Your own way" : chosen.o.cityName}</dd></div>
              {!trip.own ? <div className="flex justify-between gap-4"><dt className="text-ink-muted">Pickup</dt><dd className="text-right">{chosen.o.pickup}</dd></div> : null}
              <div className="flex justify-between gap-4"><dt className="text-ink-muted">Travellers</dt><dd className="tnum text-right">{t} × {rupees(price)}</dd></div>
              <div className="flex justify-between gap-4 border-t border-paper-line pt-4 text-[1.0625rem]"><dt className="font-semibold">Total</dt><dd className="tnum font-semibold">{rupees(total)}</dd></div>
            </dl>
          ) : null}
          <p className="text-[0.8125rem] text-ink-muted">Seats are held for 15 minutes once you press Pay. The booking is confirmed only when your payment is verified.</p>
        </div>
      </aside>
    </div>
  );
}
