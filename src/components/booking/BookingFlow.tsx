"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError, api, getReferral } from "@/lib/client-api";
import { dateRange, rupees, year } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/brand/Logo";
import { AuthModal } from "@/components/auth/AuthModal";
import { refreshSession, useSession } from "@/lib/scout-session";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { toast } from "sonner";
import { useOrigin } from "@/components/origin/OriginContext";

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
  groupSize: string;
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

interface GuestTraveller {
  name: string;
  age: string;
  gender: string;
}

/* Razorpay's checkout.js attaches itself to window. */
interface RazorpayCtor {
  new (o: Record<string, unknown>): {
    open(): void;
    on(ev: string, cb: (r: { error?: { description?: string } }) => void): void;
  };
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

interface SavedTravellerOption {
  id: string;
  fullName: string;
  gender?: string | null;
  dateOfBirth?: string | null;
}

export function BookingFlow({ trip }: { trip: BookableTrip }) {
  const router = useRouter();
  const params = useSearchParams();
  const { origin } = useOrigin();

  // ── Authentication Gate State ──────────────────────────────────────────────
  // The site-wide session is the one source of truth, so signing in from the
  // header, from this page's own sign-in, or in another tab all show here.
  const { me, refresh: refreshMe } = useSession();
  const user = me ?? null;
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // ── 15-Minute Seat Hold Countdown Timer (synced to real server expiresAt once held) ──
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [mobileBreakdownOpen, setMobileBreakdownOpen] = useState(false);
  const [refApplied, setRefApplied] = useState(false);
  const [invalidField, setInvalidField] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // One pay button on screen at a time: the phone's sticky bar steps aside
  // while the checkout's own Pay button is in view, and comes back when it isn't.
  const payButtonRef = useRef<HTMLButtonElement>(null);
  const [payButtonInView, setPayButtonInView] = useState(false);

  useEffect(() => {
    if (!holdExpiresAt) {
      setSecondsLeft(null);
      return;
    }
    const calc = () => Math.max(0, Math.floor((new Date(holdExpiresAt).getTime() - Date.now()) / 1000));
    setSecondsLeft(calc());
    const timer = window.setInterval(() => {
      setSecondsLeft(calc());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [holdExpiresAt]);

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const focusAndScroll = (elementId: string, msg: string) => {
    setInvalidField(elementId);
    setError(msg);
    requestAnimationFrame(() => {
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if ("focus" in el) (el as HTMLElement).focus({ preventScroll: true });
      }
    });
  };

  // ── Departure Selection ─────────────────────────────────────────────────────
  const choices = useMemo(
    () =>
      trip.departures.flatMap((d) =>
        d.origins.map((o) => ({ key: `${d.id}|${o.city}`, dep: d, o }))
      ),
    [trip]
  );
  const initial = `${params.get("dep") ?? ""}|${params.get("from") ?? ""}`;
  const [sel, setSel] = useState(choices.some((c) => c.key === initial) ? initial : choices[0]?.key ?? "");
  const guestParam = params.get("guests");
  const initialTravellers = guestParam ? Math.max(1, Math.min(20, parseInt(guestParam, 10))) : 2;
  const [travellers, setTravellers] = useState(initialTravellers);
  const [live, setLive] = useState<Record<string, LivePackage> | null>(null);

  // Keep the address in step with the choices, so a reload or a shared link keeps them.
  const syncUrl = (next: { dep?: string; from?: string; guests?: number }) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(next)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    window.history.replaceState(window.history.state, "", url);
  };

  // ── Traveller Details (Clean & Human) ───────────────────────────────────────
  const [t1Name, setT1Name] = useState("");
  const [t1Phone, setT1Phone] = useState("");
  const [t1Email, setT1Email] = useState("");
  const [t1Age, setT1Age] = useState("");
  const [t1Gender, setT1Gender] = useState("male");
  const [roomPreference, setRoomPreference] = useState<"twin" | "single">("twin");

  // Dynamic additional travellers list (Traveller 2, Traveller 3, etc.)
  const [otherTravellers, setOtherTravellers] = useState<GuestTraveller[]>([]);

  // Synchronize additional travellers array length
  useEffect(() => {
    const needed = Math.max(0, travellers - 1);
    setOtherTravellers((prev) => {
      if (prev.length === needed) return prev;
      if (prev.length < needed) {
        const extra = Array.from({ length: needed - prev.length }, () => ({
          name: "",
          age: "",
          gender: "female",
        }));
        return [...prev, ...extra];
      }
      return prev.slice(0, needed);
    });
  }, [travellers]);

  const updateOtherTraveller = (idx: number, field: keyof GuestTraveller, val: string) => {
    setOtherTravellers((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  // ── Payment Choice & Submission ────────────────────────────────────────────
  const [paymentChoice, setPaymentChoice] = useState<"deposit" | "full">("deposit");
  const [ref, setRef] = useState("");
  const [termsConsent, setTermsConsent] = useState(false);
  const [whatsappUpdates, setWhatsappUpdates] = useState(false);
  const [phase, setPhase] = useState<"idle" | "reserving" | "paying" | "waiting">("idle");
  const [error, setError] = useState<string | null>(null);
  const idem = useRef<{ k: string; v: string } | null>(null);

  const [savedTravellers, setSavedTravellers] = useState<SavedTravellerOption[]>([]);

  // Whenever someone signs in (here, from the header, or in another tab),
  // fill Traveller 1 from their account and load their saved co-travellers.
  // Only empty fields are filled, so nothing they typed is overwritten.
  const meId = me?.id ?? null;
  const meName = me?.name ?? "";
  const meEmail = me?.email ?? "";
  const mePhone = me?.phone ?? "";
  const [filledFor, setFilledFor] = useState<string | null>(null);
  if (meId && filledFor !== meId) {
    // Adjusting state while rendering, once per signed-in account.
    setFilledFor(meId);
    if (meName) setT1Name((p) => p.trim() || meName);
    if (meEmail) setT1Email((p) => p.trim() || meEmail);
    if (mePhone) setT1Phone((p) => p.trim() || mePhone);
  }
  useEffect(() => {
    if (!meId) return;
    let off = false;
    api<{ travellers: SavedTravellerOption[] }>("/api/user/travellers")
      .then((res) => {
        if (!off) setSavedTravellers(res?.travellers ?? []);
      })
      .catch(() => null);
    return () => {
      off = true;
    };
  }, [meId]);

  // Signed in or out in another tab: check again when this tab comes back.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshSession(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Sync default origin from OriginContext when no ?from= query param was given
  useEffect(() => {
    if (params.get("from")) return;
    const match = choices.find((c) => c.o.city === origin);
    if (match) setSel(match.key);
  }, [origin, params, choices]);

  useEffect(() => {
    let off = false;
    api<LivePackage[]>("/api/packages")
      .then((list) => {
        if (off) return;
        setLive(Object.fromEntries(list.map((p) => [p.slug, p])));
      })
      .catch(() => null);
    return () => {
      off = true;
    };
  }, []);

  useEffect(() => {
    const savedRef = getReferral() ?? "";
    if (savedRef) {
      setRef(savedRef);
      setRefApplied(true);
    }
  }, []);

  // Restore / persist booking draft in sessionStorage so AuthModal sign-in or reloads preserve inputs
  const draftKey = `onex.draft.${trip.slug}`;
  const draftLoadedRef = useRef(false);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.t1Name) setT1Name((p) => p || d.t1Name);
        if (d.t1Phone) setT1Phone((p) => p || d.t1Phone);
        if (d.t1Email) setT1Email((p) => p || d.t1Email);
        if (d.t1Age) setT1Age(d.t1Age);
        if (d.t1Gender) setT1Gender(d.t1Gender);
        if (d.roomPreference === "twin" || d.roomPreference === "single") setRoomPreference(d.roomPreference);
        if (d.paymentChoice === "deposit" || d.paymentChoice === "full") setPaymentChoice(d.paymentChoice);
        if (Array.isArray(d.otherTravellers) && d.otherTravellers.length) setOtherTravellers(d.otherTravellers);
      }
    } catch {
      /* ignore */
    } finally {
      draftLoadedRef.current = true;
    }
  }, [draftKey]);

  useEffect(() => {
    if (!draftLoadedRef.current) return;
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ t1Name, t1Phone, t1Email, t1Age, t1Gender, otherTravellers, roomPreference, paymentChoice })
      );
    } catch {
      /* ignore */
    }
  }, [draftKey, t1Name, t1Phone, t1Email, t1Age, t1Gender, otherTravellers, roomPreference, paymentChoice]);

  const chosen = choices.find((c) => c.key === sel);
  const slug = chosen ? packageSlug(trip.slug, chosen.dep.id, chosen.o.city) : "";
  const livePkg = live?.[slug];
  const price = livePkg?.priceFrom ?? chosen?.o.pricePerPerson ?? 0;
  const seats = livePkg ? livePkg.seatsLeft : chosen?.o.seatsAvailable ?? 0;
  const notBookable = live !== null && !livePkg;
  const soldOut = livePkg ? livePkg.soldOut : chosen ? chosen.o.status === "full" || chosen.o.status === "closed" : false;
  useEffect(() => {
    const el = payButtonRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // The bottom margin matches the sticky bar's height, so the bar hands over
    // exactly as the real button rises above it.
    const io = new IntersectionObserver(([entry]) => setPayButtonInView(entry.isIntersecting), {
      rootMargin: "0px 0px -104px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [soldOut]);
  const maxT = Math.max(1, Math.min(20, seats));
  const t = Math.min(travellers, maxT);

  // Room supplement
  const singleSupplement = roomPreference === "single" ? 14000 * t : 0;
  const total = price * t + singleSupplement;

  // 25% Holding Deposit
  const depositAmount = Math.round(total * 0.25);
  const payableAmount = paymentChoice === "deposit" ? depositAmount : total;
  const balanceAmount = total - payableAmount;

  // ── Booking Submit Handler ─────────────────────────────────────────────────
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!chosen || notBookable || busy) return;

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    if (!t1Name.trim()) {
      focusAndScroll("t1-name", "Please enter Traveller 1 full name.");
      return;
    }
    if (!t1Phone.trim()) {
      focusAndScroll("t1-phone", "Please enter Traveller 1 phone number.");
      return;
    }
    if (!t1Email.trim()) {
      focusAndScroll("t1-email", "Please enter Traveller 1 email address.");
      return;
    }

    for (let i = 0; i < otherTravellers.length; i++) {
      if (!otherTravellers[i].name.trim()) {
        focusAndScroll(`guest-name-${i}`, `Please enter the name for Traveller ${i + 2}.`);
        return;
      }
    }

    if (!termsConsent) {
      focusAndScroll("b-consent", "Please agree to the booking cancellation terms to proceed.");
      return;
    }

    setInvalidField(null);
    setError(null);
    setPhase("reserving");

    const key = `${slug}:${t}:${t1Email}:${t1Phone}`;
    if (!idem.current || idem.current.k !== key) {
      idem.current = { k: key, v: crypto.randomUUID() };
    }

    // Manifest structure for admin operations
    const manifestData = [
      {
        fullName: t1Name.trim(),
        age: t1Age ? parseInt(t1Age, 10) : 28,
        gender: t1Gender,
        isLead: true,
      },
      ...otherTravellers.map((g) => ({
        fullName: g.name.trim(),
        age: g.age ? parseInt(g.age, 10) : 28,
        gender: g.gender,
        isLead: false,
      })),
    ];

    try {
      const b = await api<BookingResp>("/api/bookings", {
        body: {
          packageSlug: slug,
          travellers: t,
          leadName: t1Name.trim(),
          leadEmail: t1Email.trim().toLowerCase(),
          leadPhone: t1Phone.trim(),
          referralCode: ref.trim() || undefined,
          idempotencyKey: idem.current.v,
          whatsappUpdates,
          manifest: manifestData,
          emergencyContact: null,
          dietary: "Standard",
          roomPreference,
          paymentChoice,
          payableAmount,
        },
      });

      try {
        sessionStorage.setItem(`onex.bk.${b.bookingNumber}`, b.accessToken);
      } catch {
        /* storage unavailable */
      }
      if (!PAYMENTS_ENABLED) {
        // Demo checkout: a real payment record and a confirmed booking, with no money moved.
        setPhase("paying");
        try {
          await api("/api/payments/demo", {
            body: { bookingNumber: b.bookingNumber, paymentChoice },
            headers: { "x-booking-token": b.accessToken },
          });
        } catch (payErr) {
          // The booking itself is saved. Send the guest to it rather than leave them on a form.
          toast.error("Payment didn't finish", {
            description: `${payErr instanceof ApiError ? payErr.message : "Please try again."} Booking ${b.bookingNumber} is saved in your account.`,
          });
          router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
          return;
        }
        try {
          sessionStorage.removeItem(draftKey);
        } catch {
          /* ignore */
        }
        setPhase("waiting");
        toast.success("Payment received, booking confirmed", { description: `Booking ${b.bookingNumber}` });
        router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
        return;
      }
      if (b.expiresAt) {
        setHoldExpiresAt(b.expiresAt);
      }
      const authHeader = { "x-booking-token": b.accessToken };

      setPhase("paying");
      const order = await api<OrderResp>("/api/payments/create-order", {
        body: { bookingNumber: b.bookingNumber, amount: payableAmount },
        headers: authHeader,
      });

      if (!(await loadRazorpay()) || !window.Razorpay) {
        throw new ApiError("Unable to load secure payment gateway. Please try again.", 0);
      }

      const rz = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "One X Destiny",
        description: `${trip.name} (${paymentChoice === "deposit" ? "25% Deposit" : "Full Payment"})`,
        order_id: order.orderId,
        prefill: order.prefill,
        notes: order.notes,
        theme: { color: "#8A6D33" },
        modal: {
          ondismiss: () => {
            setPhase("idle");
            const msg = "Payment wasn't completed. Your seats stay held for 15 minutes; click Pay again to continue.";
            setError(msg);
            toast.info("Payment window closed", {
              description: "Your seats remain locked for 15 minutes. Tap Pay again whenever you are ready.",
            });
          },
        },
        handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setPhase("waiting");
          try {
            await api("/api/payments/verify", {
              body: { ...r, bookingNumber: b.bookingNumber },
              headers: authHeader,
            });
            toast.success("Payment received, booking confirmed", {
              description: "Your expedition card and reservation have been confirmed.",
            });
          } catch {
            /* Webhook will reconcile */
            toast.info("Checking your payment", {
              description: "Your transaction is being verified with the bank gateway.",
            });
          }
          try {
            sessionStorage.removeItem(draftKey);
          } catch {
            /* ignore */
          }
          router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
        },
      });

      rz.on("payment.failed", (r) => {
        setPhase("idle");
        const msg = r.error?.description ?? "Payment failed. Please retry with UPI, card, or netbanking.";
        setError(msg);
        toast.error("Payment didn't go through", {
          description: msg,
        });
      });
      rz.open();
    } catch (err) {
      setPhase("idle");
      const msg =
        err instanceof ApiError
          ? /gateway not configured/i.test(err.message)
            ? "Online payment isn't switched on yet. Your seats are held for 15 minutes. Message the team to pay another way."
            : err.message
          : "Something went wrong. Please try again.";
      setError(msg);
      toast.error("Booking not held", {
        description: msg,
      });
    }
  }

  const busy = phase !== "idle";

  const travellersReady = Boolean(
    t1Name.trim() && t1Phone.trim() && t1Email.trim() && otherTravellers.every((g) => g.name.trim())
  );

  // ── Single-Page Booking Flow ───────────────────────────────────────────────
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16 pb-32 lg:pb-0">
      <form ref={formRef} onSubmit={onSubmit} className="grid gap-8 sm:gap-10">
        {/* Step Progress Pills */}
        <nav aria-label="Checkout steps" className="flex flex-wrap items-center gap-2">
          {[
            { id: "bf-step-1", no: "01", label: "Dates & City", done: Boolean(chosen) },
            { id: "bf-step-2", no: "02", label: "Travellers", done: travellersReady },
            { id: "bf-step-3", no: "03", label: "Stay & Pay", done: termsConsent },
          ].map((st) => (
            <a
              key={st.id}
              href={`#${st.id}`}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                st.done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                  : "border-paper-line bg-paper-0 text-ink-muted hover:border-ink/40 hover:text-ink"
              }`}
            >
              <span className="font-mono text-[0.6875rem]">{st.done ? "✓" : st.no}</span>
              <span>{st.label}</span>
            </a>
          ))}
        </nav>

        {/* User Status Bar & Seat Hold Indicator */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[0.8125rem] ${
            secondsLeft !== null
              ? "border-amber-200 bg-amber-50/60"
              : "border-paper-line bg-paper-0"
          }`}
        >
          <div className="flex items-center gap-2 text-ink">
            <span className={`h-2 w-2 rounded-full ${secondsLeft !== null ? "bg-amber-600 animate-pulse" : "bg-ok-paper"}`} />
            {secondsLeft !== null ? (
              <span className="font-[family-name:var(--font-mono)] font-medium">
                {secondsLeft > 0 ? (
                  <>
                    Seats Held for <strong className="text-amber-800 tnum">{formatTimer(secondsLeft)}</strong> — Complete payment to lock
                  </>
                ) : (
                  <span className="text-crimson font-semibold">Seat hold expired — tap Pay to refresh hold</span>
                )}
              </span>
            ) : (
              <span className="font-medium text-ink-soft">
                {PAYMENTS_ENABLED ? (
                  <>
                    Seats lock for <strong className="text-ink">15 minutes</strong> once you proceed to payment
                  </>
                ) : (
                  <>Your seats are confirmed the moment payment goes through.</>
                )}
              </span>
            )}
          </div>
          {/* Signed-in guests already have the account menu; only guests need the prompt. */}
          {!user && (
            <div className="flex items-center gap-3">
              <span className="text-ink-muted">Not signed in</span>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="font-medium text-xs text-brass underline hover:text-ink"
              >
                Sign in to link reservation
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[0.875rem] text-red-700">
            {error}
          </div>
        )}

        {/* ── 1. Departure Date & Origin ───────────────────────── */}
        <fieldset id="bf-step-1" className="grid scroll-mt-24 gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Departure Date & City</legend>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-paper-line bg-paper-line" role="radiogroup">
            {choices.map(({ key, dep, o }) => {
              const lp = live?.[packageSlug(trip.slug, dep.id, o.city)];
              const left = lp ? lp.seatsLeft : o.seatsAvailable;
              const full = lp ? lp.soldOut : o.status === "full" || o.status === "closed";
              return (
                <label
                  key={key}
                  className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-4 bg-paper-0 p-4 sm:p-5 transition-colors ${
                    sel === key ? "outline outline-2 -outline-offset-2 outline-ink bg-white" : "hover:bg-white"
                  } ${full ? "opacity-55" : ""}`}
                >
                  <input
                    type="radio"
                    name="dep"
                    value={key}
                    checked={sel === key}
                    disabled={full}
                    onChange={() => {
                      setSel(key);
                      const [dep, from] = key.split("|");
                      syncUrl({ dep, from });
                    }}
                    className="h-4 w-4 accent-[#c42746]"
                  />
                  <div>
                    <p className="tnum font-semibold text-[1rem]">
                      {dateRange(dep.start, dep.end)} {year(dep.start)}
                    </p>
                    <p className="text-[0.875rem] text-ink-muted">
                      {trip.own ? "Make your own way to check-in" : `Leaving from ${o.cityName}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-price font-semibold text-[1.125rem]">
                      {rupees(lp?.priceFrom ?? o.pricePerPerson)}
                    </p>
                    <p className="tnum text-[0.75rem] text-ink-muted">
                      {full ? (
                        "Full"
                      ) : live ? (
                        `${left} seats left`
                      ) : (
                        <span aria-label="Checking seats" className="inline-block h-[0.9em] w-[6em] translate-y-[0.1em] animate-pulse rounded bg-paper-line motion-reduce:animate-none" />
                      )}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Number of Travellers Selector */}
          <div className="mt-4 pt-4 border-t border-paper-line flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-ink text-[0.9375rem]">Number of Travellers</p>
              <p className="text-[0.8125rem] text-ink-muted">Select total party size for this departure</p>
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setTravellers(num);
                    syncUrl({ guests: num });
                  }}
                  className={`h-10 w-10 rounded-full border font-[family-name:var(--font-mono)] text-[0.875rem] font-semibold transition-all ${
                    travellers === num
                      ? "border-ink bg-ink text-paper-0"
                      : "border-paper-line bg-paper-50 text-ink hover:border-ink"
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </fieldset>

        {/* ── 2. Travellers Information ───────────────────────── */}
        <fieldset id="bf-step-2" className="grid scroll-mt-24 gap-6 rounded-3xl border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Traveller Details</legend>

          {/* Traveller 1 (Primary / You) */}
          <div className="rounded-3xl border border-paper-line bg-paper-50/70 p-5 grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-line pb-2">
              <h4 className="font-semibold text-ink text-[0.9375rem]">Traveller 1 (You)</h4>
              <div className="flex flex-wrap items-center gap-1.5">
                {(user ? savedTravellers : []).slice(0, 3).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setT1Name(st.fullName);
                      if (st.gender) setT1Gender(st.gender.toLowerCase());
                      if (st.dateOfBirth && /^\d{1,3}$/.test(st.dateOfBirth.trim())) {
                        setT1Age(st.dateOfBirth.trim());
                      }
                      setInvalidField(null);
                    }}
                    className="rounded-full border border-paper-line bg-paper-0 px-2.5 py-0.5 text-[0.6875rem] font-medium text-ink hover:border-crimson hover:text-crimson cursor-pointer transition-colors"
                  >
                    + {st.fullName.split(" ")[0]}
                  </button>
                ))}
                {!user && (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="text-xs text-brass font-medium hover:underline cursor-pointer"
                  >
                    Sign in to auto-fill
                  </button>
                )}
                <span className="rounded-full bg-paper-100 px-2.5 py-0.5 text-[0.6875rem] text-ink-muted uppercase">Primary</span>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field sm:col-span-2">
                <label htmlFor="t1-name">Full Name *</label>
                <input
                  id="t1-name"
                  required
                  placeholder="e.g. Vikramaditya Sharma"
                  value={t1Name}
                  onChange={(e) => {
                    setT1Name(e.target.value);
                    if (invalidField === "t1-name") setInvalidField(null);
                  }}
                  className={invalidField === "t1-name" ? "!border-crimson ring-2 ring-crimson/20" : ""}
                />
              </div>
              <div className="field">
                <label htmlFor="t1-phone">Phone Number *</label>
                <input
                  id="t1-phone"
                  required
                  type="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={t1Phone}
                  onChange={(e) => {
                    setT1Phone(e.target.value);
                    if (invalidField === "t1-phone") setInvalidField(null);
                  }}
                  className={invalidField === "t1-phone" ? "!border-crimson ring-2 ring-crimson/20" : ""}
                />
              </div>
              <div className="field">
                <label htmlFor="t1-email">Email Address *</label>
                <input
                  id="t1-email"
                  required
                  type="email"
                  placeholder="e.g. vikram@example.com"
                  value={t1Email}
                  onChange={(e) => {
                    setT1Email(e.target.value);
                    if (invalidField === "t1-email") setInvalidField(null);
                  }}
                  className={invalidField === "t1-email" ? "!border-crimson ring-2 ring-crimson/20" : ""}
                />
              </div>
              <div className="field">
                <label htmlFor="t1-age">Age</label>
                <input
                  id="t1-age"
                  type="number"
                  min={1}
                  max={120}
                  placeholder="e.g. 32"
                  value={t1Age}
                  onChange={(e) => setT1Age(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="t1-gender">Gender</label>
                <select
                  id="t1-gender"
                  value={t1Gender}
                  onChange={(e) => setT1Gender(e.target.value)}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <label className="check sm:col-span-2 cursor-pointer" htmlFor="t1-whatsapp">
                <input
                  id="t1-whatsapp"
                  type="checkbox"
                  checked={whatsappUpdates}
                  onChange={(e) => setWhatsappUpdates(e.target.checked)}
                />
                <span>
                  <span className="text-ink">Send updates about this booking to my phone on WhatsApp</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-muted">
                    Your confirmation, a nudge if a payment doesn&rsquo;t go through, and replies from our team. Reply STOP any time.
                  </span>
                </span>
              </label>
            </div>
          </div>

          {/* Additional Travellers (Traveller 2, Traveller 3, etc.) */}
          {otherTravellers.map((guest, idx) => (
            <div key={idx} className="rounded-3xl border border-paper-line bg-paper-50/70 p-5 grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-line pb-2">
                <h4 className="font-semibold text-ink text-[0.9375rem]">Traveller {idx + 2}</h4>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(user ? savedTravellers : []).slice(0, 4).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        updateOtherTraveller(idx, "name", st.fullName);
                        if (st.gender) updateOtherTraveller(idx, "gender", st.gender.toLowerCase());
                        if (st.dateOfBirth && /^\d{1,3}$/.test(st.dateOfBirth.trim())) {
                          updateOtherTraveller(idx, "age", st.dateOfBirth.trim());
                        }
                        if (invalidField === `guest-name-${idx}`) setInvalidField(null);
                      }}
                      className="rounded-full border border-paper-line bg-paper-0 px-2.5 py-0.5 text-[0.6875rem] font-medium text-ink hover:border-crimson hover:text-crimson cursor-pointer transition-colors"
                    >
                      + {st.fullName.split(" ")[0]}
                    </button>
                  ))}
                  <span className="text-[0.75rem] text-ink-muted">Co-traveller</span>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field sm:col-span-2">
                  <label htmlFor={`guest-name-${idx}`}>Full Name *</label>
                  <input
                    id={`guest-name-${idx}`}
                    required
                    placeholder={`e.g. Full name of traveller ${idx + 2}`}
                    value={guest.name}
                    onChange={(e) => {
                      updateOtherTraveller(idx, "name", e.target.value);
                      if (invalidField === `guest-name-${idx}`) setInvalidField(null);
                    }}
                    className={invalidField === `guest-name-${idx}` ? "!border-crimson ring-2 ring-crimson/20" : ""}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`guest-age-${idx}`}>Age</label>
                  <input
                    id={`guest-age-${idx}`}
                    type="number"
                    min={1}
                    max={120}
                    placeholder="e.g. 29"
                    value={guest.age}
                    onChange={(e) => updateOtherTraveller(idx, "age", e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`guest-gender-${idx}`}>Gender</label>
                  <select
                    id={`guest-gender-${idx}`}
                    value={guest.gender}
                    onChange={(e) => updateOtherTraveller(idx, "gender", e.target.value)}
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </fieldset>

        {/* ── 3. Rooming Preference ────────────────────────────── */}
        <fieldset id="bf-step-3" className="grid scroll-mt-24 gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Room Preference</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-3xl border p-4 transition-all ${
                roomPreference === "twin" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="roomPref"
                checked={roomPreference === "twin"}
                onChange={() => setRoomPreference("twin")}
                className="mt-1 h-4 w-4 accent-[#c42746]"
              />
              <div>
                <p className="font-semibold text-ink text-[0.9375rem]">Twin-Share Room</p>
                <p className="text-[0.8125rem] text-ink-muted mt-0.5">
                  Share a comfortable boutique room with your travel partner. Included in standard fare.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-3xl border p-4 transition-all ${
                roomPreference === "single" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="roomPref"
                checked={roomPreference === "single"}
                onChange={() => setRoomPreference("single")}
                className="mt-1 h-4 w-4 accent-[#c42746]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink text-[0.9375rem]">Private Single Room</p>
                  <span className="font-price text-[0.6875rem] font-bold text-brass">
                    +₹14,000
                  </span>
                </div>
                <p className="text-[0.8125rem] text-ink-muted mt-0.5">
                  Have your own private room at every boutique hotel & campsite throughout the journey.
                </p>
              </div>
            </label>
          </div>
        </fieldset>

        {/* ── 4. Payment Choice ────────────────────────────────── */}
        <fieldset className="grid gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Payment Structure</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-3xl border p-4 transition-all ${
                paymentChoice === "deposit" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="payOpt"
                checked={paymentChoice === "deposit"}
                onChange={() => setPaymentChoice("deposit")}
                className="mt-1 h-4 w-4 accent-[#c42746]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink text-[0.9375rem]">25% Holding Deposit</p>
                  <span className="rounded-full bg-brass/10 px-2 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] font-bold text-brass uppercase">
                    Popular
                  </span>
                </div>
                <p className="font-price text-[1.125rem] font-bold text-ink mt-0.5">
                  {rupees(depositAmount)} <span className="font-sans text-sm font-semibold">today</span>
                </p>
                <p className="text-[0.8125rem] text-ink-muted mt-1">
                  Locks your seats now. The remaining balance (<span className="font-price font-semibold text-ink">{rupees(balanceAmount)}</span>) is due 21 days before departure.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-3xl border p-4 transition-all ${
                paymentChoice === "full" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="payOpt"
                checked={paymentChoice === "full"}
                onChange={() => setPaymentChoice("full")}
                className="mt-1 h-4 w-4 accent-[#c42746]"
              />
              <div>
                <p className="font-semibold text-ink text-[0.9375rem]">Pay in Full (100%)</p>
                <p className="font-price text-[1.125rem] font-bold text-ink mt-0.5">
                  {rupees(total)} <span className="font-sans text-sm font-semibold">today</span>
                </p>
                <p className="text-[0.8125rem] text-ink-muted mt-1">
                  Complete payment in one step. Immediate confirmation and welcome pack dispatched.
                </p>
              </div>
            </label>
          </div>
        </fieldset>

        {/* ── Referral Voucher & Cancellation Terms ────────────── */}
        <div className="grid gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6">
          <div className="field">
            <label htmlFor="b-ref">
              Referral code or Voucher{" "}
              <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span>
            </label>
            <div className="relative flex items-center gap-2">
              <input
                id="b-ref"
                name="ref"
                value={ref}
                onChange={(e) => {
                  setRef(e.target.value.toUpperCase());
                  setRefApplied(false);
                }}
                placeholder="e.g. OXD-SC-1084 or BATCH001"
                className="flex-1 uppercase"
              />
              {ref.trim().length >= 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    setRefApplied(true);
                    toast.success("Code added", { description: `${ref.trim()} will be recorded on this booking.` });
                  }}
                  className={`h-11 shrink-0 rounded-full px-4 t-label transition-colors cursor-pointer ${
                    refApplied
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border border-paper-line bg-paper-50 text-ink hover:bg-paper-100"
                  }`}
                >
                  {refApplied ? "✓ Attached" : "Apply"}
                </button>
              ) : null}
            </div>
          </div>

          <label
            className={`check rounded-2xl border p-3.5 transition-colors cursor-pointer ${
              invalidField === "b-consent"
                ? "border-crimson bg-crimson/5"
                : "border-paper-line/80 bg-paper-50/60"
            }`}
            htmlFor="b-consent"
          >
            <input
              id="b-consent"
              type="checkbox"
              required
              checked={termsConsent}
              onChange={(e) => {
                setTermsConsent(e.target.checked);
                if (e.target.checked && invalidField === "b-consent") setInvalidField(null);
              }}
            />
            <span className="text-[0.875rem]">
              I agree to the{" "}
              <Link className="underline underline-offset-4" href="/policies/cancellation/" target="_blank">
                cancellation policy
              </Link>{" "}
              (100% refund up to 21 days before departure) and{" "}
              <Link className="underline underline-offset-4" href="/terms/" target="_blank">
                terms of service
              </Link>
              . *
            </span>
          </label>

          {soldOut ? (
            <p role="status" className="rounded-2xl border border-dashed border-paper-line bg-paper-50 p-4 text-[0.9375rem]">
              This departure is full. Please choose another date or{" "}
              <Link className="underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>
                join the waitlist
              </Link>
              .
            </p>
          ) : (
            <button
              ref={payButtonRef}
              type="submit"
              disabled={busy || notBookable || !chosen}
              className="btn btn-crimson text-center py-3.5 text-[1rem]"
            >
              {phase === "reserving"
                ? "Holding your seats…"
                : phase === "paying"
                ? PAYMENTS_ENABLED
                  ? "Opening Razorpay Gateway…"
                  : "Processing payment…"
                : phase === "waiting"
                ? "Confirming Reservation…"
                : !user
                ? `Sign in to pay · ${rupees(payableAmount)}`
                : `Pay ${rupees(payableAmount)} ${paymentChoice === "deposit" ? "(25% Deposit)" : "(Full Amount)"}`}
            </button>
          )}

          {PAYMENTS_ENABLED ? (
            <p className="flex items-center gap-2 text-[0.8125rem] text-ink-muted">
              <Icon name="lock" size={14} className="text-brass" />
              256-bit encrypted checkout via Razorpay (UPI, Credit/Debit cards, Netbanking).
            </p>
          ) : (
            <p className="text-[0.8125rem] text-ink-muted">
              Demo checkout: the payment is recorded and the booking confirmed, but no money is taken.
            </p>
          )}
        </div>
      </form>

      {/* ── Sticky Summary Sidebar ──────────────────────────────── */}
      <aside aria-label="Reservation summary" className="lg:sticky lg:top-24 lg:self-start">
        <div className="grid gap-5 rounded-3xl border border-paper-line bg-paper-0 p-6 shadow-xs">
          <div>
            <p className="t-meta text-ink-muted">
              {trip.type === "tour" ? "Tour" : "Vacation"} · {trip.days} days · {trip.destinationCity}
            </p>
            <h2 className="t-heading-m mt-1">{trip.name}</h2>
          </div>

          {chosen && (
            <dl className="grid gap-3 border-t border-paper-line pt-4 text-[0.875rem]">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Dates</dt>
                <dd className="font-semibold text-right">
                  {dateRange(chosen.dep.start, chosen.dep.end)} {year(chosen.dep.start)}
                </dd>
              </div>

              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{trip.own ? "Arrival" : "Departure City"}</dt>
                <dd className="text-right">{trip.own ? "Make your own way" : chosen.o.cityName}</dd>
              </div>

              {!trip.own && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-muted">Pickup Point</dt>
                  <dd className="text-right text-[0.8125rem]">{chosen.o.pickup}</dd>
                </div>
              )}

              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Travellers</dt>
                <dd className="font-price font-semibold text-right">
                  {t} × {rupees(price)}
                </dd>
              </div>

              {roomPreference === "single" && (
                <div className="flex justify-between gap-4 text-brass">
                  <dt>Private Room Supplement</dt>
                  <dd className="font-price font-semibold text-right">+{rupees(singleSupplement)}</dd>
                </div>
              )}

              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Taxes & Fees</dt>
                <dd className="text-right text-[0.8125rem] text-ok-paper">Included</dd>
              </div>

              <div className="flex justify-between gap-4 border-t border-paper-line pt-3 text-[1rem]">
                <dt className="font-semibold text-ink">Total Expedition Fare</dt>
                <dd className="font-price font-bold text-ink">{rupees(total)}</dd>
              </div>

              <div className="flex justify-between gap-4 border border-brass/25 bg-brass/5 p-3 rounded-2xl text-[1rem]">
                <dt className="font-bold text-brass">
                  {paymentChoice === "deposit" ? "Due Today (25% Deposit)" : "Payable Today (100%)"}
                </dt>
                <dd className="font-price font-bold text-brass">{rupees(payableAmount)}</dd>
              </div>

              {paymentChoice === "deposit" && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-muted">Balance, due 21 days before departure</dt>
                  <dd className="font-price font-semibold text-right">{rupees(balanceAmount)}</dd>
                </div>
              )}
            </dl>
          )}

          <div className="border-t border-paper-line pt-4 grid gap-2 text-[0.75rem] text-ink-muted">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
              <span>100% refund up to 21 days before day zero</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
              <span>{trip.own ? trip.groupSize : `Group of ${trip.groupSize}`}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
              <span>Dedicated Host throughout the journey</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sticky Bottom Price Breakdown + Pay Bar */}
      {chosen && !soldOut ? (
        <div
          data-away={payButtonInView ? "true" : "false"}
          aria-hidden={payButtonInView || undefined}
          inert={payButtonInView || undefined}
          className="oxd-paybar fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-paper-line bg-paper-0 px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgb(39_38_45/0.1)] lg:hidden"
        >
          <div className="oxd-collapse" data-open={mobileBreakdownOpen ? "true" : "false"}>
            <div className="oxd-collapse__inner">
              <div className="mb-2.5 grid gap-1.5 rounded-2xl border border-paper-line bg-paper-50 p-3 text-xs text-ink-soft">
                <div className="flex justify-between">
                  <span>{dateRange(chosen.dep.start, chosen.dep.end)} · {t} {t === 1 ? "guest" : "guests"}</span>
                  <span className="font-price font-semibold text-ink">{rupees(price * t)}</span>
                </div>
                {roomPreference === "single" ? (
                  <div className="flex justify-between text-brass">
                    <span>Private single room</span>
                    <span className="font-price font-semibold">+{rupees(singleSupplement)}</span>
                  </div>
                ) : null}
                {paymentChoice === "deposit" ? (
                  <div className="flex justify-between text-ink-muted">
                    <span>Remaining balance (due 21d prior)</span>
                    <span className="font-price">{rupees(balanceAmount)}</span>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileBreakdownOpen((o) => !o)}
              className="min-w-0 flex-1 text-left cursor-pointer"
            >
              <p className="font-price truncate text-[1.125rem] font-bold leading-tight text-ink">
                <span key={payableAmount} className="oxd-price-tick">
                  {rupees(payableAmount)}
                </span>
                <span className="ml-1 text-[0.6875rem] font-medium text-brass">
                  {paymentChoice === "deposit" ? "25% deposit" : "full fare"}
                </span>
              </p>
              <p className="mt-1 flex items-center gap-1 text-[0.8125rem] text-ink-muted underline underline-offset-2">
                <span>{mobileBreakdownOpen ? "Hide breakdown" : "View fare breakdown"}</span>
              </p>
            </button>

            <button
              type="button"
              disabled={busy || notBookable}
              onClick={() => formRef.current?.requestSubmit()}
              className="inline-flex h-12 min-w-[8.5rem] shrink-0 items-center justify-center rounded-full bg-crimson px-6 text-[0.9375rem] font-semibold text-ivory shadow-xs transition-all hover:bg-crimson-deep active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              {phase !== "idle" ? "Processing…" : !user ? "Sign in & Pay" : "Pay Now"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Sign in / Verification Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        tripName={trip.name}
        defaultEmail={t1Email}
        defaultName={t1Name}
        defaultPhone={t1Phone}
        onSuccess={() => {
          // Updates the shared session, which fills the form and the header.
          void refreshMe();
          setAuthModalOpen(false);
        }}
      />
    </div>
  );
}
