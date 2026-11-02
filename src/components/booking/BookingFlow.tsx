"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError, api, getReferral } from "@/lib/client-api";
import { dateRange, rupees, year } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/brand/Logo";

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

interface GuestTraveller {
  name: string;
  age: string;
  gender: string;
}

interface AuthUser {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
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

export function BookingFlow({ trip }: { trip: BookableTrip }) {
  const router = useRouter();
  const params = useSearchParams();

  // ── Authentication Gate State ──────────────────────────────────────────────
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authMode, setAuthMode] = useState<"otp" | "password">("otp");
  const [otpStep, setOtpStep] = useState<"send" | "verify">("send");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpName, setOtpName] = useState("");
  const [otpPhone, setOtpPhone] = useState("");
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [otpCode, setOtpCode] = useState("");
  const [challengeToken, setChallengeToken] = useState("");

  // Password fallback state
  const [authEmailOrPhone, setAuthEmailOrPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // ── 15-Minute Seat Hold Countdown Timer ─────────────────────────────────────
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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
  const [phase, setPhase] = useState<"idle" | "reserving" | "paying" | "waiting">("idle");
  const [error, setError] = useState<string | null>(null);
  const idem = useRef<{ k: string; v: string } | null>(null);

  // Load current session
  useEffect(() => {
    api<AuthUser>("/api/auth/me")
      .then((u) => {
        setUser(u);
        if (u.name) setT1Name(u.name);
        if (u.email) setT1Email(u.email);
        if (u.phone) setT1Phone(u.phone);
      })
      .catch(() => setUser(null))
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => setRef(getReferral() ?? ""), []);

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

  const chosen = choices.find((c) => c.key === sel);
  const slug = chosen ? packageSlug(trip.slug, chosen.dep.id, chosen.o.city) : "";
  const livePkg = live?.[slug];
  const price = livePkg?.priceFrom ?? chosen?.o.pricePerPerson ?? 0;
  const seats = livePkg ? livePkg.seatsLeft : chosen?.o.seatsAvailable ?? 0;
  const notBookable = live !== null && !livePkg;
  const soldOut = livePkg ? livePkg.soldOut : chosen ? chosen.o.status === "full" || chosen.o.status === "closed" : false;
  const maxT = Math.max(1, Math.min(20, seats));
  const t = Math.min(travellers, maxT);

  // Room supplement
  const singleSupplement = roomPreference === "single" ? 14000 * t : 0;
  const total = price * t + singleSupplement;

  // 25% Holding Deposit
  const depositAmount = Math.round(total * 0.25);
  const payableAmount = paymentChoice === "deposit" ? depositAmount : total;
  const balanceAmount = total - payableAmount;

  // ── Authentication Handlers (OTP & Password) ───────────────────────────────
  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (!otpEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(otpEmail.trim())) {
      setAuthError("Please enter a valid email address.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api<{ challengeToken: string }>("/api/auth/otp/send", {
        body: {
          email: otpEmail.trim(),
          name: otpName.trim() || undefined,
          phone: otpPhone.trim() || undefined,
          whatsappConsent,
        },
      });
      setChallengeToken(res.challengeToken);
      setOtpStep("verify");
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : "Failed to send verification code. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setAuthError("Please enter the 6-digit code received on your email.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api<AuthUser>("/api/auth/otp/verify", {
        body: {
          email: otpEmail.trim(),
          otp: otpCode.trim(),
          challengeToken,
          name: otpName.trim() || undefined,
          phone: otpPhone.trim() || undefined,
        },
      });
      setUser(res);
      if (res.name || otpName.trim()) setT1Name(res.name || otpName.trim());
      if (res.email || otpEmail.trim()) setT1Email(res.email || otpEmail.trim());
      if (res.phone || otpPhone.trim()) setT1Phone(res.phone || otpPhone.trim());
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : "Invalid or expired code. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePasswordLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (!authEmailOrPhone.trim() || !authPassword.trim()) {
      setAuthError("Please enter your email or phone number and password.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api<AuthUser>("/api/auth/login", {
        body: { email: authEmailOrPhone.trim(), password: authPassword.trim() },
      });
      setUser(res);
      if (res.name) setT1Name(res.name);
      if (res.email) setT1Email(res.email);
      if (res.phone) setT1Phone(res.phone);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : "Authentication failed. Please check your details.");
    } finally {
      setAuthBusy(false);
    }
  }

  // ── Booking Submit Handler ─────────────────────────────────────────────────
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!chosen || notBookable || busy) return;

    if (!t1Name.trim() || !t1Phone.trim() || !t1Email.trim()) {
      setError("Please fill out Traveller 1 name, phone, and email.");
      return;
    }

    for (let i = 0; i < otherTravellers.length; i++) {
      if (!otherTravellers[i].name.trim()) {
        setError(`Please enter the name for Traveller ${i + 2}.`);
        return;
      }
    }

    if (!termsConsent) {
      setError("Please agree to the booking cancellation terms.");
      return;
    }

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
        name: "ONE-X-DESTINY",
        description: `${trip.name} (${paymentChoice === "deposit" ? "25% Deposit" : "Full Payment"})`,
        order_id: order.orderId,
        prefill: order.prefill,
        notes: order.notes,
        theme: { color: "#8A6D33" },
        modal: {
          ondismiss: () => {
            setPhase("idle");
            setError("Payment wasn't completed. Your seats stay held for 15 minutes; click Pay again to continue.");
          },
        },
        handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          setPhase("waiting");
          try {
            await api("/api/payments/verify", {
              body: { ...r, bookingNumber: b.bookingNumber },
              headers: authHeader,
            });
          } catch {
            /* Webhook will reconcile */
          }
          router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
        },
      });

      rz.on("payment.failed", (r) => {
        setPhase("idle");
        setError(r.error?.description ?? "Payment failed. Please retry with UPI, card, or netbanking.");
      });
      rz.open();
    } catch (err) {
      setPhase("idle");
      setError(
        err instanceof ApiError
          ? /gateway not configured/i.test(err.message)
            ? "Online payment gateway is in test mode. Your seats are held for 15 minutes. Please contact our concierge."
            : err.message
          : "Something went wrong. Please try again."
      );
    }
  }

  const busy = phase !== "idle";

  // ── Show Loading Skeleton while checking Auth ──────────────────────────────
  if (checkingAuth) {
    return (
      <div className="grid gap-6 border border-paper-line bg-paper-0 p-8 text-center">
        <p className="text-ink-muted">Checking reservation status…</p>
      </div>
    );
  }

  // ── Authentication Gate (If not signed in) ─────────────────────────────────
  if (!user) {
    return (
      <div className="mx-auto grid max-w-lg gap-8 border border-paper-line bg-paper-0 p-6 sm:p-10 shadow-sm">
        <div className="grid gap-3 text-center justify-items-center">
          <Logo tone="paper" size="sm" asLink={false} />
          <p className="t-meta text-brass">Account Verification</p>
          <h2 className="t-display-m">
            Sign in to reserve <em className="font-normal italic">your seat.</em>
          </h2>
          <p className="text-[0.9375rem] text-ink-muted">
            {authMode === "otp"
              ? otpStep === "send"
                ? `Fast verification to secure your place on ${trip.name}.`
                : `We just sent a 6-digit verification code to ${otpEmail}.`
              : "Sign in with your email or phone and account password."}
          </p>
        </div>

        {authError && (
          <p role="alert" className="border-l-2 border-terracotta pl-3 text-[0.875rem] text-terracotta">
            {authError}
          </p>
        )}

        {authMode === "otp" ? (
          otpStep === "send" ? (
            <form onSubmit={handleSendOtp} className="grid gap-5">
              <div className="field">
                <label htmlFor="otp-email">Your Email Address *</label>
                <input
                  id="otp-email"
                  type="email"
                  required
                  autoFocus
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="e.g. yourname@example.com"
                />
              </div>

              <div className="field">
                <label htmlFor="otp-name">Your Full Name (Traveller 1)</label>
                <input
                  id="otp-name"
                  value={otpName}
                  onChange={(e) => setOtpName(e.target.value)}
                  placeholder="e.g. Vikramaditya Sharma"
                />
              </div>

              <div className="field">
                <label htmlFor="otp-phone">Mobile Phone (with country code)</label>
                <input
                  id="otp-phone"
                  type="tel"
                  value={otpPhone}
                  onChange={(e) => setOtpPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                />
              </div>

              {/* Exact WhatsApp updates consent copy requested by user */}
              <label className="flex items-start gap-2.5 cursor-pointer text-[0.8125rem] text-ink select-none">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-brass"
                />
                <span>
                  Send me trip updates on WhatsApp.{" "}
                  <span className="text-ink-muted">(optional, not needed to unlock)</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={authBusy}
                className="btn btn-primary-paper w-full text-center"
              >
                {authBusy ? "Sending code…" : "Send verification code →"}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("password");
                    setAuthError(null);
                  }}
                  className="text-[0.8125rem] text-ink-muted hover:text-ink underline"
                >
                  Or sign in with password
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="grid gap-5">
              <div className="rounded-md border border-brass/40 bg-brass/5 p-3 text-[0.875rem] text-ink">
                <p>
                  A 6-digit code has been sent to <strong>{otpEmail}</strong>.
                </p>
              </div>

              <div className="field">
                <label htmlFor="otp-code">Enter 6-Digit Code *</label>
                <input
                  id="otp-code"
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="font-[family-name:var(--font-mono)] text-center text-[1.5rem] tracking-[0.4em]"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="btn btn-primary-paper w-full text-center"
              >
                {authBusy ? "Verifying…" : "Verify & Proceed to Reservation →"}
              </button>

              <div className="flex items-center justify-between text-[0.8125rem] pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep("send");
                    setAuthError(null);
                  }}
                  className="text-ink-muted hover:text-ink underline"
                >
                  ← Edit email / details
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={authBusy}
                  className="text-brass font-medium hover:underline"
                >
                  Resend code
                </button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handlePasswordLogin} className="grid gap-5">
            <div className="field">
              <label htmlFor="pwd-ident">Email or Phone Number *</label>
              <input
                id="pwd-ident"
                required
                value={authEmailOrPhone}
                onChange={(e) => setAuthEmailOrPhone(e.target.value)}
                placeholder="e.g. vikram@example.com or +91 98765 43210"
              />
            </div>
            <div className="field">
              <label htmlFor="pwd-val">Password *</label>
              <input
                id="pwd-val"
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="btn btn-primary-paper w-full text-center"
            >
              {authBusy ? "Signing in…" : "Sign In & Continue →"}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("otp");
                  setAuthError(null);
                }}
                className="text-[0.8125rem] text-ink-muted hover:text-ink underline"
              >
                ← Back to fast Email OTP sign in
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  // ── Authenticated Booking Flow (Clean Single-Page, No Stepper Tabs) ─────────
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <form onSubmit={onSubmit} className="grid gap-10">
        {/* User Status Bar & Holding Timer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border border-paper-line bg-paper-0 px-4 py-3 text-[0.8125rem]">
          <div className="flex items-center gap-2 text-ink">
            <span className="h-2 w-2 rounded-full bg-brass animate-pulse" />
            <span className="font-[family-name:var(--font-mono)] font-medium">
              Reservation Hold: <strong className="text-brass">{formatTimer(secondsLeft)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-3 text-ink-muted">
            <span>Signed in as <strong>{user.name || user.email}</strong></span>
            <button
              type="button"
              onClick={async () => {
                await api("/api/auth/logout", { method: "POST", body: {} }).catch(() => null);
                setUser(null);
              }}
              className="underline text-[0.75rem] text-ink hover:text-brass"
            >
              Sign out
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-[0.875rem] text-red-700">
            {error}
          </div>
        )}

        {/* ── 1. Departure Date & Origin ───────────────────────── */}
        <fieldset className="grid gap-4 border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Departure Date & City</legend>
          <div className="grid gap-px border border-paper-line bg-paper-line" role="radiogroup">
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
                    onChange={() => setSel(key)}
                    className="h-4 w-4 accent-[#16140f]"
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
                    <p className="tnum font-semibold text-[1.125rem]">
                      {rupees(lp?.priceFrom ?? o.pricePerPerson)}
                    </p>
                    <p className="tnum text-[0.75rem] text-ink-muted">
                      {full ? "Full" : `${left} seats left`}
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
                  onClick={() => setTravellers(num)}
                  className={`h-10 w-10 rounded-md border font-[family-name:var(--font-mono)] text-[0.875rem] font-semibold transition-all ${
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
        <fieldset className="grid gap-6 border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Traveller Details</legend>

          {/* Traveller 1 (Primary / You) */}
          <div className="rounded-lg border border-paper-line bg-paper-50/70 p-5 grid gap-4">
            <div className="flex items-center justify-between border-b border-paper-line pb-2">
              <h4 className="font-semibold text-ink text-[0.9375rem]">Traveller 1 (You)</h4>
              <span className="rounded bg-paper-100 px-2 py-0.5 text-[0.6875rem] text-ink-muted uppercase">Primary</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field sm:col-span-2">
                <label htmlFor="t1-name">Full Name *</label>
                <input
                  id="t1-name"
                  required
                  placeholder="e.g. Vikramaditya Sharma"
                  value={t1Name}
                  onChange={(e) => setT1Name(e.target.value)}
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
                  onChange={(e) => setT1Phone(e.target.value)}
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
                  onChange={(e) => setT1Email(e.target.value)}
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
            </div>
          </div>

          {/* Additional Travellers (Traveller 2, Traveller 3, etc.) */}
          {otherTravellers.map((guest, idx) => (
            <div key={idx} className="rounded-lg border border-paper-line bg-paper-50/70 p-5 grid gap-4">
              <div className="flex items-center justify-between border-b border-paper-line pb-2">
                <h4 className="font-semibold text-ink text-[0.9375rem]">Traveller {idx + 2}</h4>
                <span className="text-[0.75rem] text-ink-muted">Co-traveller</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field sm:col-span-2">
                  <label htmlFor={`guest-name-${idx}`}>Full Name *</label>
                  <input
                    id={`guest-name-${idx}`}
                    required
                    placeholder={`e.g. Full name of traveller ${idx + 2}`}
                    value={guest.name}
                    onChange={(e) => updateOtherTraveller(idx, "name", e.target.value)}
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
        <fieldset className="grid gap-4 border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Room Preference</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-all ${
                roomPreference === "twin" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="roomPref"
                checked={roomPreference === "twin"}
                onChange={() => setRoomPreference("twin")}
                className="mt-1 h-4 w-4 accent-[#16140f]"
              />
              <div>
                <p className="font-semibold text-ink text-[0.9375rem]">Twin-Share Room</p>
                <p className="text-[0.8125rem] text-ink-muted mt-0.5">
                  Share a comfortable boutique room with your travel partner. Included in standard fare.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-all ${
                roomPreference === "single" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="roomPref"
                checked={roomPreference === "single"}
                onChange={() => setRoomPreference("single")}
                className="mt-1 h-4 w-4 accent-[#16140f]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink text-[0.9375rem]">Private Single Room</p>
                  <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-bold text-brass">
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
        <fieldset className="grid gap-4 border border-paper-line bg-paper-0 p-6">
          <legend className="t-meta text-brass px-1">Payment Structure</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-all ${
                paymentChoice === "deposit" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="payOpt"
                checked={paymentChoice === "deposit"}
                onChange={() => setPaymentChoice("deposit")}
                className="mt-1 h-4 w-4 accent-[#16140f]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink text-[0.9375rem]">25% Holding Deposit</p>
                  <span className="rounded bg-brass/10 px-1.5 py-0.2 font-[family-name:var(--font-mono)] text-[0.625rem] font-bold text-brass uppercase">
                    Popular
                  </span>
                </div>
                <p className="font-[family-name:var(--font-mono)] text-[1.125rem] font-bold text-ink mt-0.5">
                  {rupees(depositAmount)} today
                </p>
                <p className="text-[0.8125rem] text-ink-muted mt-1">
                  Locks your seats now. The remaining balance ({rupees(balanceAmount)}) is due 21 days before departure.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-all ${
                paymentChoice === "full" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
              }`}
            >
              <input
                type="radio"
                name="payOpt"
                checked={paymentChoice === "full"}
                onChange={() => setPaymentChoice("full")}
                className="mt-1 h-4 w-4 accent-[#16140f]"
              />
              <div>
                <p className="font-semibold text-ink text-[0.9375rem]">Pay in Full (100%)</p>
                <p className="font-[family-name:var(--font-mono)] text-[1.125rem] font-bold text-ink mt-0.5">
                  {rupees(total)} today
                </p>
                <p className="text-[0.8125rem] text-ink-muted mt-1">
                  Complete payment in one step. Immediate confirmation and welcome pack dispatched.
                </p>
              </div>
            </label>
          </div>
        </fieldset>

        {/* ── Referral Voucher & Cancellation Terms ────────────── */}
        <div className="grid gap-4">
          <div className="field">
            <label htmlFor="b-ref">
              Referral code or Voucher{" "}
              <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span>
            </label>
            <input
              id="b-ref"
              name="ref"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="e.g. OXD-SC-1084"
            />
          </div>

          <label className="check" htmlFor="b-consent">
            <input
              id="b-consent"
              type="checkbox"
              required
              checked={termsConsent}
              onChange={(e) => setTermsConsent(e.target.checked)}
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
            <p role="status" className="border border-dashed border-paper-line bg-paper-0 p-4 text-[0.9375rem]">
              This departure is full. Please choose another date or{" "}
              <Link className="underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>
                join the waitlist
              </Link>
              .
            </p>
          ) : (
            <button
              type="submit"
              disabled={busy || notBookable || !chosen || !termsConsent}
              className="btn btn-primary-paper text-center py-3.5 text-[1rem]"
            >
              {phase === "reserving"
                ? "Holding your seats…"
                : phase === "paying"
                ? "Opening Razorpay Gateway…"
                : phase === "waiting"
                ? "Confirming Reservation…"
                : `Pay ${rupees(payableAmount)} ${paymentChoice === "deposit" ? "(25% Deposit)" : "(Full Amount)"}`}
            </button>
          )}

          <p className="flex items-center gap-2 text-[0.8125rem] text-ink-muted">
            <Icon name="lock" size={14} className="text-brass" />
            256-bit encrypted checkout via Razorpay (UPI, Credit/Debit cards, Netbanking).
          </p>
        </div>
      </form>

      {/* ── Sticky Summary Sidebar ──────────────────────────────── */}
      <aside aria-label="Reservation summary" className="lg:sticky lg:top-24 lg:self-start">
        <div className="grid gap-5 border border-paper-line bg-paper-0 p-6 shadow-xs">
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
                <dd className="font-semibold text-right">
                  {t} × {rupees(price)}
                </dd>
              </div>

              {roomPreference === "single" && (
                <div className="flex justify-between gap-4 text-brass">
                  <dt>Private Room Supplement</dt>
                  <dd className="font-semibold text-right">+{rupees(singleSupplement)}</dd>
                </div>
              )}

              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Taxes & Fees</dt>
                <dd className="text-right text-[0.8125rem] text-ok-paper">Included</dd>
              </div>

              <div className="flex justify-between gap-4 border-t border-paper-line pt-3 text-[1rem]">
                <dt className="font-semibold text-ink">Total Expedition Fare</dt>
                <dd className="font-bold text-ink">{rupees(total)}</dd>
              </div>

              <div className="flex justify-between gap-4 border-t border-brass/30 bg-brass/5 p-2.5 rounded text-[1rem]">
                <dt className="font-bold text-brass">
                  {paymentChoice === "deposit" ? "Due Today (25% Deposit)" : "Payable Today (100%)"}
                </dt>
                <dd className="font-bold text-brass">{rupees(payableAmount)}</dd>
              </div>

              {paymentChoice === "deposit" && (
                <div className="flex justify-between gap-4 text-[0.8125rem] text-ink-muted px-1">
                  <dt>Remaining Balance</dt>
                  <dd className="font-semibold text-right">{rupees(balanceAmount)}</dd>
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
              <span>Small cohort guaranteed (max 8–12 travellers)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ok-paper" />
              <span>Dedicated Host throughout the journey</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
