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

interface CoTraveller {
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

export function BookingFlow({ trip }: { trip: BookableTrip }) {
  const router = useRouter();
  const params = useSearchParams();

  // ── Step Navigation ──────────────────────────────────────────────────────────
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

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

  // ── Step 1: Dates & Departure Selection ─────────────────────────────────────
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

  // ── Step 2: Traveller Manifest (Govt Compliance & Rooming) ───────────────────
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadAge, setLeadAge] = useState("");
  const [leadGender, setLeadGender] = useState("male");
  const [roomPreference, setRoomPreference] = useState<"twin" | "single">("twin");

  // Dynamic co-travellers list
  const [coTravellers, setCoTravellers] = useState<CoTraveller[]>([]);

  // Synchronize co-travellers array length with party size
  useEffect(() => {
    const needed = Math.max(0, travellers - 1);
    setCoTravellers((prev) => {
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

  const updateCoTraveller = (idx: number, field: keyof CoTraveller, val: string) => {
    setCoTravellers((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  // ── Step 3: Safety & Invoicing ──────────────────────────────────────────────
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("Spouse");
  const [dietary, setDietary] = useState("Standard");
  const [dietaryNotes, setDietaryNotes] = useState("");
  const [fitnessConsent, setFitnessConsent] = useState(false);
  const [needsGstin, setNeedsGstin] = useState(false);
  const [gstin, setGstin] = useState("");
  const [companyName, setCompanyName] = useState("");

  // ── Step 4: Payment Choice & Verification ───────────────────────────────────
  const [paymentChoice, setPaymentChoice] = useState<"deposit" | "full">("deposit");
  const [ref, setRef] = useState("");
  const [termsConsent, setTermsConsent] = useState(false);
  const [phase, setPhase] = useState<"idle" | "reserving" | "paying" | "waiting">("idle");
  const [error, setError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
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
  const price = livePkg?.priceFrom ?? chosen?.o.pricePerPerson ?? 0;
  const seats = livePkg ? livePkg.seatsLeft : chosen?.o.seatsAvailable ?? 0;
  const notBookable = live !== null && !livePkg;
  const soldOut = livePkg ? livePkg.soldOut : chosen ? chosen.o.status === "full" || chosen.o.status === "closed" : false;
  const maxT = Math.max(1, Math.min(20, seats));
  const t = Math.min(travellers, maxT);

  // Single Room supplement calculation
  const singleSupplement = roomPreference === "single" ? 14000 * t : 0;
  const total = price * t + singleSupplement;

  // 25% Holding Deposit calculation
  const depositAmount = Math.round(total * 0.25);
  const payableAmount = paymentChoice === "deposit" ? depositAmount : total;
  const balanceAmount = total - payableAmount;

  // ── Step Navigation & Validation ───────────────────────────────────────────
  const validateStep = (s: number): boolean => {
    setStepError(null);
    if (s === 1) {
      if (!chosen) {
        setStepError("Please select an available departure date and city.");
        return false;
      }
      return true;
    }
    if (s === 2) {
      if (!leadName.trim() || !leadPhone.trim() || !leadEmail.trim()) {
        setStepError("Please complete all lead traveller required fields (Name, Phone, Email).");
        return false;
      }
      for (let i = 0; i < coTravellers.length; i++) {
        if (!coTravellers[i].name.trim()) {
          setStepError(`Please provide the legal name for Co-Traveller #${i + 2}.`);
          return false;
        }
      }
      return true;
    }
    if (s === 3) {
      if (!emergencyName.trim() || !emergencyPhone.trim()) {
        setStepError("Please provide an emergency contact name and phone number for expedition safety.");
        return false;
      }
      if (!fitnessConsent) {
        setStepError("Please confirm the physical fitness and high-altitude health declaration.");
        return false;
      }
      if (needsGstin && (!gstin.trim() || !companyName.trim())) {
        setStepError("Please provide your Company Legal Name and 15-digit GSTIN.");
        return false;
      }
      return true;
    }
    return true;
  };

  const handleNextStep = (next: 1 | 2 | 3 | 4) => {
    if (validateStep(currentStep)) {
      setCurrentStep(next);
      window.scrollTo({ top: 120, behavior: "smooth" });
    }
  };

  // ── Submit & Initiate Payment ──────────────────────────────────────────────
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!chosen) return;
    if (!validateStep(3)) {
      setCurrentStep(3);
      return;
    }
    if (!termsConsent) {
      setError("Please agree to the cancellation terms and booking conditions.");
      return;
    }

    setError(null);
    const ikeyBase = `${slug}:${t}:${payableAmount}`;
    if (!idem.current || idem.current.k !== ikeyBase) idem.current = { k: ikeyBase, v: crypto.randomUUID() };

    try {
      setPhase("reserving");

      const manifestData = [
        { name: leadName.trim(), age: leadAge, gender: leadGender, role: "lead" },
        ...coTravellers.map((c, i) => ({
          name: c.name.trim(),
          age: c.age,
          gender: c.gender,
          role: `traveller_${i + 2}`,
        })),
      ];

      const b = await api<BookingResp>("/api/bookings", {
        body: {
          packageSlug: slug,
          travellers: t,
          leadName: leadName.trim(),
          leadEmail: leadEmail.trim().toLowerCase(),
          leadPhone: leadPhone.trim(),
          referralCode: ref.trim() || undefined,
          idempotencyKey: idem.current.v,
          manifest: manifestData,
          emergencyContact: {
            name: emergencyName.trim(),
            phone: emergencyPhone.trim(),
            relation: emergencyRelation,
          },
          dietary: `${dietary}${dietaryNotes ? ` (${dietaryNotes})` : ""}`,
          roomPreference,
          gstin: needsGstin ? gstin.trim() : null,
          companyName: needsGstin ? companyName.trim() : null,
          paymentChoice,
          payableAmount,
        },
      });

      try {
        sessionStorage.setItem(`onex.bk.${b.bookingNumber}`, b.accessToken);
      } catch {
        /* storage unavailable */
      }
      const auth = { "x-booking-token": b.accessToken };

      setPhase("paying");
      const order = await api<OrderResp>("/api/payments/create-order", {
        body: { bookingNumber: b.bookingNumber, amount: payableAmount },
        headers: auth,
      });

      if (!(await loadRazorpay()) || !window.Razorpay) {
        throw new ApiError("We couldn't load the secure payment gateway. Your seats remain held for 15 minutes; please try again.", 0);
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
              headers: auth,
            });
          } catch {
            /* Webhook will reconcile authoritative state */
          }
          router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
        },
      });

      rz.on("payment.failed", (r) => {
        setPhase("idle");
        setError(r.error?.description ?? "The payment attempt failed. You can retry with another method.");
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

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <form onSubmit={onSubmit} className="grid gap-10">
        {/* Top Session Security Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border border-paper-line bg-paper-0 px-4 py-3 text-[0.8125rem]">
          <div className="flex items-center gap-2 text-ink">
            <span className="h-2 w-2 rounded-full bg-brass animate-pulse" />
            <span className="font-[family-name:var(--font-mono)] font-medium">
              Expedition Hold: <strong className="text-brass">{formatTimer(secondsLeft)}</strong>
            </span>
          </div>
          <span className="text-ink-muted">Small cohort departure (8–12 travellers max)</span>
        </div>

        {/* ── Progressive Stepper Header ──────────────────────── */}
        <div className="grid grid-cols-4 gap-2 border-b border-paper-line pb-4">
          {[
            { step: 1, label: "01 Departure" },
            { step: 2, label: "02 Manifest" },
            { step: 3, label: "03 Safety" },
            { step: 4, label: "04 Payment" },
          ].map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => {
                if (item.step < currentStep || validateStep(currentStep)) {
                  setCurrentStep(item.step as 1 | 2 | 3 | 4);
                }
              }}
              className={`text-left transition-all ${
                currentStep === item.step
                  ? "border-b-2 border-ink pb-1 font-semibold text-ink"
                  : currentStep > item.step
                  ? "text-ink/60 hover:text-ink cursor-pointer"
                  : "text-ink/30 cursor-not-allowed"
              }`}
            >
              <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider block">
                {item.label}
              </span>
            </button>
          ))}
        </div>

        {stepError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-[0.875rem] text-red-700">
            {stepError}
          </div>
        )}

        {/* ── STEP 1: Date & Departure City ─────────────────────── */}
        {currentStep === 1 && (
          <div className="grid gap-8">
            <fieldset className="grid gap-4">
              <legend className="t-meta mb-2 text-brass">1 · Date & Departure Origin</legend>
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
                        name="choice"
                        value={key}
                        checked={sel === key}
                        disabled={full}
                        onChange={() => setSel(key)}
                        className="h-5 w-5 accent-[#16140f]"
                      />
                      <span className="grid gap-0.5">
                        <span className="font-[family-name:var(--font-display)] text-[1.125rem] font-semibold text-ink">
                          {dateRange(dep.start, dep.end)} {year(dep.start)}
                        </span>
                        <span className="text-[0.875rem] text-ink-muted">
                          {trip.own ? "Make your own way" : `From ${o.cityName}`} ·{" "}
                          <span className="font-medium text-brass">{full ? "Full" : `${left} seats remaining`}</span>
                        </span>
                        {!trip.own && o.pickup && (
                          <span className="text-[0.75rem] text-ink-muted/80">Assembly: {o.pickup}</span>
                        )}
                      </span>
                      <span className="font-[family-name:var(--font-mono)] text-right font-semibold text-ink">
                        {rupees(lp?.priceFrom ?? o.pricePerPerson)}
                        <span className="block text-[0.6875rem] font-normal text-ink-muted">per person</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {liveErr && (
                <p className="text-[0.8125rem] text-ink-muted">
                  Live availability is checking cached rates; final confirmed seat locks are verified at checkout.
                </p>
              )}
            </fieldset>

            <fieldset className="grid gap-4">
              <legend className="t-meta mb-2 text-brass">Party Size</legend>
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  className="btn btn-ghost-paper !min-h-11 !px-0 w-11"
                  aria-label="One fewer traveller"
                  onClick={() => setTravellers(Math.max(1, t - 1))}
                >
                  −
                </button>
                <span className="font-[family-name:var(--font-mono)] min-w-8 text-center text-[1.5rem] font-semibold" aria-live="polite">
                  {t}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost-paper !min-h-11 !px-0 w-11"
                  aria-label="One more traveller"
                  onClick={() => setTravellers(Math.min(maxT, t + 1))}
                >
                  +
                </button>
                <span className="text-[0.875rem] text-ink-muted">
                  {t === 1 ? "1 Traveller" : `${t} Travellers`} · Small cohort capped at 12 travellers
                </span>
              </div>
            </fieldset>

            <button
              type="button"
              onClick={() => handleNextStep(2)}
              className="btn btn-primary-paper justify-self-start mt-2"
            >
              Continue to Traveller Manifest →
            </button>
          </div>
        )}

        {/* ── STEP 2: Traveller Manifest (Govt Compliance & Rooming) ── */}
        {currentStep === 2 && (
          <div className="grid gap-8">
            <div className="rounded-lg border border-paper-line bg-paper-50 p-4 text-[0.875rem] text-ink-muted">
              <p>
                <strong>Government & Permit Compliance:</strong> As required by regional administrations and hotel guest
                registries for remote Indian destinations, legal names matching photo ID (Aadhaar / Voter ID / Passport)
                are mandatory for all travellers in your party.
              </p>
            </div>

            {/* Lead Traveller */}
            <fieldset className="grid gap-5 border border-paper-line bg-paper-0 p-6">
              <legend className="t-meta text-brass px-1">Traveller 01 · Lead Contact</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field sm:col-span-2">
                  <label htmlFor="b-name">Legal Full Name (as on Photo ID) *</label>
                  <input
                    id="b-name"
                    required
                    placeholder="e.g. Arjun Dev Sharma"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="b-phone">WhatsApp / Mobile *</label>
                  <input
                    id="b-phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="b-email">Email Address *</label>
                  <input
                    id="b-email"
                    type="email"
                    required
                    placeholder="arjun@domain.com"
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="b-age">Age (Years)</label>
                  <input
                    id="b-age"
                    type="number"
                    min="5"
                    max="99"
                    placeholder="e.g. 32"
                    value={leadAge}
                    onChange={(e) => setLeadAge(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="b-gender">Gender</label>
                  <select
                    id="b-gender"
                    value={leadGender}
                    onChange={(e) => setLeadGender(e.target.value)}
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Non-binary / Other</option>
                  </select>
                </div>
              </div>
            </fieldset>

            {/* Additional Travellers */}
            {coTravellers.map((ct, idx) => (
              <fieldset key={idx} className="grid gap-5 border border-paper-line bg-paper-0 p-6">
                <legend className="t-meta text-brass px-1">
                  Traveller {String(idx + 2).padStart(2, "0")} · Companion
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="field sm:col-span-2">
                    <label>Legal Full Name (as on Photo ID) *</label>
                    <input
                      required
                      placeholder={`Companion #${idx + 1} full legal name`}
                      value={ct.name}
                      onChange={(e) => updateCoTraveller(idx, "name", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Age (Years)</label>
                    <input
                      type="number"
                      min="5"
                      max="99"
                      placeholder="e.g. 29"
                      value={ct.age}
                      onChange={(e) => updateCoTraveller(idx, "age", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Gender</label>
                    <select
                      value={ct.gender}
                      onChange={(e) => updateCoTraveller(idx, "gender", e.target.value)}
                    >
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="other">Non-binary / Other</option>
                    </select>
                  </div>
                </div>
              </fieldset>
            ))}

            {/* Rooming Preference */}
            <fieldset className="grid gap-4 border border-paper-line bg-paper-0 p-6">
              <legend className="t-meta text-brass px-1">Rooming Preference</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-all ${
                    roomPreference === "twin" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="room"
                    checked={roomPreference === "twin"}
                    onChange={() => setRoomPreference("twin")}
                    className="mt-1 h-4 w-4 accent-[#16140f]"
                  />
                  <div>
                    <p className="font-semibold text-ink text-[0.9375rem]">Twin Sharing Room</p>
                    <p className="text-[0.8125rem] text-ink-muted">Included in base fare. Room with your companion or paired by gender.</p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-all ${
                    roomPreference === "single" ? "border-ink bg-white shadow-xs" : "border-paper-line bg-paper-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="room"
                    checked={roomPreference === "single"}
                    onChange={() => setRoomPreference("single")}
                    className="mt-1 h-4 w-4 accent-[#16140f]"
                  />
                  <div>
                    <p className="font-semibold text-ink text-[0.9375rem]">
                      Private Room Supplement <span className="text-brass font-normal">(+₹14,000)</span>
                    </p>
                    <p className="text-[0.8125rem] text-ink-muted">A private room to yourself at all boutique havelis, camps, and stays.</p>
                  </div>
                </label>
              </div>
            </fieldset>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="btn btn-ghost-paper"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => handleNextStep(3)}
                className="btn btn-primary-paper"
              >
                Continue to Safety & Preferences →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Safety & Invoicing ─────────────────────────── */}
        {currentStep === 3 && (
          <div className="grid gap-8">
            {/* Emergency Contact */}
            <fieldset className="grid gap-5 border border-paper-line bg-paper-0 p-6">
              <legend className="t-meta text-brass px-1">Emergency Contact (Required for Expedition Safety)</legend>
              <p className="text-[0.8125rem] text-ink-muted">
                Someone not travelling with you whom our operations desk can reach in case of mountain transit delays.
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="field">
                  <label htmlFor="em-name">Contact Full Name *</label>
                  <input
                    id="em-name"
                    required
                    placeholder="e.g. Radhika Sharma"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="em-phone">Contact Phone *</label>
                  <input
                    id="em-phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="em-rel">Relationship</label>
                  <select
                    id="em-rel"
                    value={emergencyRelation}
                    onChange={(e) => setEmergencyRelation(e.target.value)}
                  >
                    <option value="Spouse">Spouse</option>
                    <option value="Parent">Parent</option>
                    <option value="Sibling">Sibling</option>
                    <option value="Child">Child</option>
                    <option value="Friend">Friend / Colleague</option>
                  </select>
                </div>
              </div>
            </fieldset>

            {/* Dietary Requirements */}
            <fieldset className="grid gap-4 border border-paper-line bg-paper-0 p-6">
              <legend className="t-meta text-brass px-1">Dietary Preferences</legend>
              <div className="flex flex-wrap gap-2.5">
                {["Standard", "Vegetarian", "Jain", "Vegan", "Non-vegetarian"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDietary(d)}
                    className={`rounded-full border px-3.5 py-1.5 text-[0.8125rem] transition-colors ${
                      dietary === d
                        ? "border-ink bg-ink text-ivory font-medium"
                        : "border-paper-line bg-white text-ink hover:border-ink/40"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="field mt-2">
                <label htmlFor="d-notes">Allergies or specific culinary notes (optional)</label>
                <input
                  id="d-notes"
                  placeholder="e.g. Peanut allergy, gluten sensitivity, etc."
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                />
              </div>
            </fieldset>

            {/* Health & High Altitude Fitness Declaration */}
            <div className="rounded-lg border border-brass/40 bg-brass/5 p-5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={fitnessConsent}
                  onChange={(e) => setFitnessConsent(e.target.checked)}
                  className="mt-1 h-5 w-5 accent-[#16140f]"
                />
                <span className="text-[0.875rem] leading-relaxed text-ink">
                  <strong>Health & Elevation Declaration:</strong> I confirm that all travellers in my party are in sound
                  physical health, capable of active walking/terrain stairs, and have reviewed altitude precautions for this
                  destination. *
                </span>
              </label>
            </div>

            {/* Business GSTIN (Optional) */}
            <fieldset className="grid gap-4 border border-paper-line bg-paper-0 p-6">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={needsGstin}
                  onChange={(e) => setNeedsGstin(e.target.checked)}
                  className="h-4 w-4 accent-[#16140f]"
                />
                <span className="font-semibold text-ink text-[0.875rem]">
                  I need a Tax Invoice for business expense (GSTIN)
                </span>
              </label>
              {needsGstin && (
                <div className="mt-2 grid gap-4 sm:grid-cols-2 pt-2 border-t border-paper-line">
                  <div className="field">
                    <label>Registered Company Name *</label>
                    <input
                      placeholder="e.g. Acme Studio Pvt Ltd"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>15-Digit GSTIN Number *</label>
                    <input
                      placeholder="e.g. 07AAAAA0000A1Z5"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    />
                  </div>
                  <p className="text-[0.75rem] text-ink-muted sm:col-span-2">
                    Invoiced under SAC 998552 (Tour Operator Services) with 5% GST breakdown.
                  </p>
                </div>
              )}
            </fieldset>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="btn btn-ghost-paper"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => handleNextStep(4)}
                className="btn btn-primary-paper"
              >
                Continue to Payment & Review →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Review & Payment Options ───────────────────── */}
        {currentStep === 4 && (
          <div className="grid gap-8">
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
                        Recommended
                      </span>
                    </div>
                    <p className="font-[family-name:var(--font-mono)] text-[1.125rem] font-bold text-ink mt-0.5">
                      {rupees(depositAmount)} today
                    </p>
                    <p className="text-[0.8125rem] text-ink-muted mt-1">
                      Locks your seats immediately. Remaining balance ({rupees(balanceAmount)}) due 21 days before departure.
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
                      Complete payment now. Instant confirmation and expedition pass dispatched.
                    </p>
                  </div>
                </label>
              </div>
            </fieldset>

            {/* Scout Code */}
            <div className="field">
              <label htmlFor="b-ref">
                Scout code or Referral voucher{" "}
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

            {/* Cancellation terms */}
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
                  100% refund cancellation policy
                </Link>{" "}
                (full refund up to 21 days before travel) and{" "}
                <Link className="underline underline-offset-4" href="/terms/" target="_blank">
                  booking terms
                </Link>
                . *
              </span>
            </label>

            {error && <p role="alert" className="border-l-2 border-terracotta pl-3 text-[0.9375rem]">{error}</p>}

            {notBookable && (
              <p role="status" className="border border-dashed border-paper-line bg-paper-0 p-4 text-[0.9375rem]">
                This date isn&rsquo;t open for online booking yet.{" "}
                <Link className="underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>
                  Send an enquiry
                </Link>{" "}
                and we&rsquo;ll confirm it with you.
              </p>
            )}

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setCurrentStep(3)}
                className="btn btn-ghost-paper"
              >
                ← Back
              </button>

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
                  className="btn btn-primary-paper text-center"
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
            </div>

            <p className="flex items-center gap-2 text-[0.8125rem] text-ink-muted">
              <Icon name="lock" size={14} className="text-brass" />
              Payments are 256-bit encrypted via Razorpay (UPI, Credit/Debit cards, Netbanking). Card details are never stored.
            </p>
          </div>
        )}
      </form>

      {/* ── Sticky Itemized Ledger Sidebar ──────────────────────── */}
      <aside aria-label="Your reservation ledger" className="lg:sticky lg:top-24 lg:self-start">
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
                <dt className="text-ink-muted">Cohort Dates</dt>
                <dd className="font-semibold text-right">
                  {dateRange(chosen.dep.start, chosen.dep.end)} {year(chosen.dep.start)}
                </dd>
              </div>

              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{trip.own ? "Arrival" : "Departure Origin"}</dt>
                <dd className="text-right">{trip.own ? "Make your own way" : chosen.o.cityName}</dd>
              </div>

              {!trip.own && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-muted">Assembly Point</dt>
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
                <dt className="text-ink-muted">GST (SAC 998552, 5%)</dt>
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
                  <dt>Balance (Due 21 days before)</dt>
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
              <span>Named Expedition Host throughout</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
