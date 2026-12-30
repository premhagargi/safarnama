"use client";

import { useCountStep } from "@/components/analytics/CountStep";
import { MIN_AGE, ageProblem } from "@/lib/trip-rules";
import { PlaceName } from "@/components/trip/PlaceName";
import { POLICY_SUMMARY } from "@/lib/cancellation-policy";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, api, getReferral, guestMessage } from "@/lib/client-api";
import { rupees, year } from "@/lib/format";
import { countWord, dateSpan } from "@/lib/leave";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { AuthModal } from "@/components/auth/AuthModal";
import { refreshSession, useSession } from "@/lib/scout-session";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { bookingTotal } from "@/lib/booking-total";
import { toast } from "sonner";
import { useOrigin } from "@/components/origin/OriginContext";
import { ChoiceRow, FieldError, GenderPick, Part, SavedPeople, Stepper, TextField } from "./checkout";

export interface BookableOrigin {
  city: string;
  cityName: string;
  pricePerPerson: number;
  /** Extra per person for a private room; 0 when it costs nothing more. */
  singleSupplement: number;
  seatsAvailable: number;
  status: "open" | "confirmed" | "full" | "closed";
  pickup: string;
  /** Working days away, from this city on these dates. */
  leave: number;
  /** The day they leave home, when it is before the first date. */
  leavesOn: string | null;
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
  /** Trips abroad ask the guest to confirm travel insurance. */
  abroad: boolean;
  /** The group can pay in shares (the shares table exists). */
  splitReady: boolean;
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

export function BookingFlow({ trip, tripHref, thumb, photo }: { trip: BookableTrip; tripHref: string; thumb: ReactNode; photo: ReactNode }) {
  const router = useRouter();
  const params = useSearchParams();
  const { origin } = useOrigin();
  useCountStep("checkout", trip.slug);

  // ── Authentication Gate State ──────────────────────────────────────────────
  // The site-wide session is the one source of truth, so signing in from the
  // header, from this page's own sign-in, or in another tab all show here.
  const { me, refresh: refreshMe } = useSession();
  const user = me ?? null;
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // ── 15-Minute Seat Hold Countdown Timer (synced to real server expiresAt once held) ──
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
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
  const [t1Gender, setT1Gender] = useState("");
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
          gender: "",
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

  // ── Submission ────────────────────────────────────────────
  const [ref, setRef] = useState("");
  const [termsConsent, setTermsConsent] = useState(false);
  const [whatsappUpdates, setWhatsappUpdates] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [insured, setInsured] = useState(false);
  // Demo checkout only for now: the group pays in shares by link (src/lib/split-pay.ts).
  const [paySplit, setPaySplit] = useState(false);
  // Someone at home the trip host can call if something happens to the group.
  const [ecName, setEcName] = useState("");
  const [ecPhone, setEcPhone] = useState("");
  const [ecRelation, setEcRelation] = useState("");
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
        if (Array.isArray(d.otherTravellers) && d.otherTravellers.length) setOtherTravellers(d.otherTravellers);
        if (d.ec && typeof d.ec === "object") {
          if (typeof d.ec.name === "string") setEcName((p) => p || d.ec.name);
          if (typeof d.ec.phone === "string") setEcPhone((p) => p || d.ec.phone);
          if (typeof d.ec.relation === "string") setEcRelation((p) => p || d.ec.relation);
        }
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
        JSON.stringify({ t1Name, t1Phone, t1Email, t1Age, t1Gender, otherTravellers, roomPreference, ec: { name: ecName, phone: ecPhone, relation: ecRelation } })
      );
    } catch {
      /* ignore */
    }
  }, [draftKey, t1Name, t1Phone, t1Email, t1Age, t1Gender, otherTravellers, roomPreference, ecName, ecPhone, ecRelation]);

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
  // Only the people who fit on this departure: the form, the checks and the booking all use this list.
  const companions = otherTravellers.slice(0, t - 1);

  // The server works the total out with the same function.
  const roomExtra = chosen?.o.singleSupplement ?? 0;
  const { supplement: singleSupplement, total } = bookingTotal({
    pricePerPerson: price,
    travellers: t,
    room: roomPreference,
    singleSupplement: roomExtra,
  });

  // ── Booking Submit Handler ─────────────────────────────────────────────────
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!chosen || notBookable || busy) return;

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    if (!t1Name.trim()) {
      focusAndScroll("t1-name", "Add your name as it is on your ID.");
      return;
    }
    if (!t1Phone.trim()) {
      focusAndScroll("t1-phone", "Add a phone number we can reach you on.");
      return;
    }
    if (!t1Email.trim()) {
      focusAndScroll("t1-email", "Add your email. The booking goes there.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t1Email.trim())) {
      focusAndScroll("t1-email", "That email doesn't look right. Check for a missing @ or dot.");
      return;
    }

    const ageOk = (v: string) => /^\d{1,3}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 120;
    if (!ageOk(t1Age)) {
      focusAndScroll("t1-age", "Add your age.");
      return;
    }
    for (let i = 0; i < companions.length; i++) {
      if (!companions[i].name.trim()) {
        focusAndScroll(`guest-name-${i}`, "Add their name as it is on their ID.");
        return;
      }
      if (!ageOk(companions[i].age)) {
        focusAndScroll(`guest-age-${i}`, "Add their age.");
        return;
      }
    }
    const ages = [Number(t1Age), ...companions.map((g) => Number(g.age))];
    const agesWrong = ageProblem(ages);
    if (agesWrong) {
      const young = ages.findIndex((a) => a < MIN_AGE);
      // Under 12: point at that traveller. Under 18 with no adult: point at the lead, who must be one.
      focusAndScroll(young === 0 || young === -1 ? "t1-age" : `guest-age-${young - 1}`, agesWrong);
      return;
    }

    if (!ecName.trim()) {
      focusAndScroll("ec-name", "Add someone we can call in an emergency.");
      return;
    }
    if (ecPhone.replace(/\D/g, "").length < 8) {
      focusAndScroll("ec-phone", "Add their phone number.");
      return;
    }
    if (ecPhone.replace(/\D/g, "").slice(-10) === t1Phone.replace(/\D/g, "").slice(-10)) {
      focusAndScroll("ec-phone", "This is your own number. Add someone who isn't on this trip.");
      return;
    }

    if (trip.abroad && !insured) {
      focusAndScroll("b-insurance", "Confirm travel insurance before you pay. It's required on trips abroad.");
      return;
    }
    if (!termsConsent) {
      focusAndScroll("b-consent", "Please agree to these before you pay.");
      return;
    }

    setInvalidField(null);
    setError(null);
    setPhase("reserving");

    const key = `${slug}:${t}:${t1Email}:${t1Phone}:${roomPreference}:${total}`;
    if (!idem.current || idem.current.k !== key) {
      idem.current = { k: key, v: crypto.randomUUID() };
    }

    // Manifest structure for admin operations
    const manifestData = [
      {
        fullName: t1Name.trim(),
        age: t1Age ? parseInt(t1Age, 10) : undefined,
        gender: t1Gender || undefined,
        isLead: true,
      },
      ...companions.map((g) => ({
        fullName: g.name.trim(),
        age: g.age ? parseInt(g.age, 10) : undefined,
        gender: g.gender || undefined,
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
          photoConsent,
          insuranceConfirmed: trip.abroad ? insured : undefined,
          manifest: manifestData,
          emergencyContact: { name: ecName.trim(), phone: ecPhone.trim(), relation: ecRelation.trim() },
          dietary: "Standard",
          roomPreference,
          paymentChoice: "full",
          payableAmount: total,
        },
      });

      try {
        sessionStorage.setItem(`onex.bk.${b.bookingNumber}`, b.accessToken);
      } catch {
        /* storage unavailable */
      }
      if (splitting) {
        // Split: the booking holds the seats; each share is paid from the trip page or its link.
        setPhase("paying");
        try {
          await api(`/api/user/bookings/${encodeURIComponent(b.bookingNumber)}/split`, { body: {} });
          // The lead's own share first, as the group's organiser: it confirms the booking.
          await api(`/api/user/bookings/${encodeURIComponent(b.bookingNumber)}/split`, { body: { pay: "mine" } });
        } catch (splitErr) {
          toast.error("Couldn't split the payment", {
            description: `${guestMessage(splitErr, "Please try again.")} Booking ${b.bookingNumber} is saved. Finish paying your share on your trip page.`,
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
        toast.success("Your share is paid and the booking is confirmed", { description: `Send each person their link. Booking ${b.bookingNumber}` });
        router.push(`/booking/?n=${encodeURIComponent(b.bookingNumber)}`);
        return;
      }
      if (!PAYMENTS_ENABLED) {
        // Demo checkout: a real payment record and a confirmed booking, with no money moved.
        setPhase("paying");
        try {
          await api("/api/payments/demo", {
            body: { bookingNumber: b.bookingNumber, paymentChoice: "full" },
            headers: { "x-booking-token": b.accessToken },
          });
        } catch (payErr) {
          // The booking itself is saved. Send the guest to it rather than leave them on a form.
          toast.error("Payment didn't finish", {
            description: `${guestMessage(payErr, "Please try again.")} Booking ${b.bookingNumber} is saved in your account.`,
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
        body: { bookingNumber: b.bookingNumber, amount: b.totalAmount ?? total },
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
        description: trip.name,
        order_id: order.orderId,
        prefill: order.prefill,
        notes: order.notes,
        theme: { color: "#c42746" },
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
              description: `Booking ${b.bookingNumber}`,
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
            : guestMessage(err)
          : "That didn't go through. Nothing was charged. Try again.";
      setError(msg);
      toast.error("Booking not held", {
        description: msg,
      });
    }
  }

  const busy = phase !== "idle";

  const problem = (id: string) => (invalidField === id ? error : null);
  const clear = (id: string) => {
    if (invalidField !== id) return;
    setInvalidField(null);
    setError(null);
  };

  // ── What the guest picks from ──────────────────────────────────────────────
  const city = chosen?.o.city ?? "";
  /** The departures as dates, each priced from the chosen city, or the first one still open. */
  const dates = trip.departures.map((d) => {
    const isFull = (o: BookableOrigin) => live?.[packageSlug(trip.slug, d.id, o.city)]?.soldOut ?? (o.status === "full" || o.status === "closed");
    const row = d.origins.find((o) => o.city === city && !isFull(o)) ?? d.origins.find((o) => !isFull(o)) ?? d.origins.find((o) => o.city === city) ?? d.origins[0];
    const pkg = row ? live?.[packageSlug(trip.slug, d.id, row.city)] : undefined;
    return { dep: d, row, full: d.origins.every(isFull), left: pkg?.seatsLeft ?? row?.seatsAvailable ?? 0, price: pkg?.priceFrom ?? row?.pricePerPerson ?? 0 };
  });
  const pick = (dep: string, from: string) => {
    setSel(`${dep}|${from}`);
    syncUrl({ dep, from });
  };
  const setCount = (n: number) => {
    setTravellers(n);
    syncUrl({ guests: n });
  };
  const people = user ? savedTravellers.slice(0, 5) : [];
  const savedById = (id: string) => savedTravellers.find((p) => p.id === id);

  const when = chosen ? `${dateSpan(chosen.dep.start, chosen.dep.end)} ${year(chosen.dep.start)}` : "";
  const forWhom = t === 1 ? "one" : countWord(t).toLowerCase();
  const canSplit = !PAYMENTS_ENABLED && trip.splitReady && t >= 2;
  const splitting = canSplit && paySplit;
  const share = t >= 2 ? Math.floor((total * 100) / t) / 100 : total;
  const payLabel =
    phase === "reserving"
      ? "Holding your seats…"
      : phase === "paying"
        ? PAYMENTS_ENABLED ? "Opening the payment window…" : "Processing payment…"
        : phase === "waiting"
          ? "Confirming your booking…"
          : !user
            ? "Sign in to pay"
            : splitting
              ? `Pay my share, ${rupees(total - share * (t - 1))}`
              : `Pay ${rupees(total)}`;

  const lines = chosen ? (
    <dl className="grid gap-2.5 text-[0.9375rem]">
      <SumLine k={`${t} ${t === 1 ? "person" : "people"} at ${rupees(price)}`} v={rupees(price * t)} />
      {singleSupplement > 0 ? <SumLine k="A room each" v={rupees(singleSupplement)} /> : null}
      <SumLine k="GST (5%)" v="Included" />
    </dl>
  ) : null;

  // ── The page ───────────────────────────────────────────────────────────────
  return (
    <div className="pb-32 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16 lg:pb-0 xl:gap-24">
      <form ref={formRef} onSubmit={onSubmit} noValidate className="grid content-start gap-11 lg:gap-14">
        {/* What is being booked, in one sentence that follows every choice below. */}
        <header className="oxd-block relative -mx-5 -mt-px bg-sky-soft px-5 pb-10 pt-3 md:-mx-8 md:px-8 lg:mx-0 lg:mt-0 lg:rounded-none lg:bg-transparent lg:p-0">
          <Link href={tripHref} className="-ml-1.5 inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-ink-soft transition-colors hover:text-ink">
            <HouseIcon name="arrowLeft" size={20} />
            Back to the trip
          </Link>
          <div className="mt-1 flex items-center gap-4 lg:mt-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-[clamp(1.625rem,7.2vw,2.125rem)] font-bold leading-[1.1] tracking-[-0.03em] text-ink text-balance lg:text-[2.75rem] lg:leading-[1.06]">
                {countWord(trip.days)} days in {trip.name.split(":")[0]}, for {forWhom}.
              </h1>
              {chosen ? (
                <p className="mt-2 text-base leading-snug text-ink-soft lg:text-lg">
                  <span data-move={`dates:${trip.slug}`} className="inline-block">{when}</span>
                  {trip.own ? "" : `, from ${chosen.o.cityName}`}
                </p>
              ) : null}
            </div>
            <div aria-hidden data-move={`photo:${trip.slug}`} className="relative h-[84px] w-[84px] flex-none overflow-hidden rounded-full bg-paper-100 lg:hidden">{thumb}</div>
          </div>
        </header>

        <Part id="bf-when" title="When">
          <div role="radiogroup" aria-labelledby="bf-when" className="-mx-1 grid gap-1 lg:-mx-4">
            {dates.map(({ dep, row, full, left, price: each }) => (
              <ChoiceRow
                key={dep.id}
                name="dep"
                value={dep.id}
                checked={chosen?.dep.id === dep.id}
                disabled={full || !row}
                onSelect={() => row && pick(dep.id, row.city)}
                title={`${dateSpan(dep.start, dep.end)}${year(dep.start) === year(trip.departures[0].start) ? "" : ` ${year(dep.start)}`}`}
                detail={
                  full ? (
                    "Full"
                  ) : (
                    <>
                      {row && !trip.own && row.city !== city && !row.leavesOn ? <span className="block">From {row.cityName}</span> : null}
                      {row?.leavesOn ? <span className="block">You leave {row.cityName} {row.leavesOn}</span> : null}
                      <span className="inline-block">{row?.leave === 0 ? "No leave needed," : `${row?.leave} ${row?.leave === 1 ? "day" : "days"} of leave,`}</span>{" "}
                      {live ? (
                        `${left} ${left === 1 ? "seat" : "seats"} left`
                      ) : (
                        <span aria-label="checking seats" className="inline-block h-[0.8em] w-[5.2em] translate-y-[0.1em] animate-pulse rounded-full bg-paper-line motion-reduce:animate-none" />
                      )}
                    </>
                  )
                }
                right={full ? null : <span className="tnum">{rupees(each)}</span>}
              />
            ))}
          </div>
          {!trip.own && chosen && chosen.dep.origins.length > 1 ? (
            <div className="grid gap-2.5">
              <p id="bf-from" className="text-base font-semibold text-ink">Leaving from</p>
              <div role="group" aria-labelledby="bf-from" className="flex flex-wrap gap-2">
                {chosen.dep.origins.map((o) => {
                  const isFull = live?.[packageSlug(trip.slug, chosen.dep.id, o.city)]?.soldOut ?? (o.status === "full" || o.status === "closed");
                  const on = o.city === city;
                  return (
                    <button
                      key={o.city}
                      type="button"
                      aria-pressed={on}
                      disabled={isFull}
                      onClick={() => pick(chosen.dep.id, o.city)}
                      className={`min-h-12 rounded-full px-5 text-base font-semibold transition-colors ${
                        on ? "bg-ink text-ivory" : isFull ? "cursor-not-allowed bg-paper-50 text-ink-muted line-through" : "cursor-pointer bg-paper-100 text-ink hover:bg-paper-line"
                      }`}
                    >
                      {o.cityName}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </Part>

        <Part id="bf-who" title="Who’s going">
          <div className="flex items-center justify-between gap-4">
            <p className="text-base leading-snug text-ink">
              <span className="block font-semibold">Travellers</span>
              <span className="block text-[0.9375rem] text-ink-muted">You included</span>
            </p>
            <Stepper value={t} max={maxT} onChange={setCount} />
          </div>

          {me === null ? (
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[24px] bg-honey-soft py-4 pl-5 pr-4">
              <p className="max-w-[34ch] text-base leading-snug text-ink">Sign in and we&rsquo;ll fill in what we already know.</p>
              <button type="button" onClick={() => setAuthModalOpen(true)} className="min-h-12 cursor-pointer rounded-full bg-ink px-6 text-base font-semibold text-ivory transition-colors hover:bg-night-800">
                Sign in
              </button>
            </div>
          ) : null}

          <div className="grid gap-4">
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">You</h3>
            <SavedPeople
              people={people}
              onPick={(id) => {
                const p = savedById(id);
                if (!p) return;
                setT1Name(p.fullName);
                if (p.gender) setT1Gender(p.gender.toLowerCase());
                const age = ageOf(p.dateOfBirth);
                if (age) setT1Age(age);
                clear("t1-name");
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="t1-name" label="Full name, as on your ID" autoComplete="name" value={t1Name} error={problem("t1-name")} onValue={(v) => { setT1Name(v); clear("t1-name"); }} className="sm:col-span-2" />
              <TextField id="t1-phone" label="Phone" type="tel" autoComplete="tel" value={t1Phone} error={problem("t1-phone")} onValue={(v) => { setT1Phone(v); clear("t1-phone"); }} />
              <TextField id="t1-email" label="Email" type="email" autoComplete="email" value={t1Email} error={problem("t1-email")} onValue={(v) => { setT1Email(v); clear("t1-email"); }} />
              <TextField id="t1-age" label="Age" type="number" inputMode="numeric" min={1} max={120} value={t1Age} error={problem("t1-age")} onValue={(v) => { setT1Age(v); clear("t1-age"); }} />
              <GenderPick name="you" value={t1Gender} onChange={setT1Gender} />
            </div>
            <label className="check cursor-pointer !text-base" htmlFor="t1-whatsapp">
              <input id="t1-whatsapp" type="checkbox" checked={whatsappUpdates} onChange={(e) => setWhatsappUpdates(e.target.checked)} />
              <span>
                <span className="text-ink">Send updates about this booking to my phone on WhatsApp</span>
                <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">
                  Your confirmation, a nudge if a payment doesn&rsquo;t go through, and replies from our team. Reply STOP any time.
                </span>
              </span>
            </label>
            <label className="check cursor-pointer !text-base" htmlFor="t1-photos">
              <input id="t1-photos" type="checkbox" checked={photoConsent} onChange={(e) => setPhotoConsent(e.target.checked)} />
              <span>
                <span className="text-ink">Photos of me from the trip can appear in One X Destiny&rsquo;s posts</span>
                <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">
                  On our site and social pages. Leave it off and we&rsquo;ll keep you out of them. You can change this on your trip page, and we ask the others in your group on the trip.
                </span>
              </span>
            </label>
          </div>

          {companions.map((guest, idx) => (
            <div key={idx} className="grid gap-4 border-t border-paper-line/70 pt-6">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">Traveller {idx + 2}</h3>
              <SavedPeople
                people={people}
                onPick={(id) => {
                  const p = savedById(id);
                  if (!p) return;
                  updateOtherTraveller(idx, "name", p.fullName);
                  if (p.gender) updateOtherTraveller(idx, "gender", p.gender.toLowerCase());
                  const age = ageOf(p.dateOfBirth);
                  if (age) updateOtherTraveller(idx, "age", age);
                  clear(`guest-name-${idx}`);
                }}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id={`guest-name-${idx}`}
                  label="Full name, as on their ID"
                  autoComplete="off"
                  value={guest.name}
                  error={problem(`guest-name-${idx}`)}
                  onValue={(v) => { updateOtherTraveller(idx, "name", v); clear(`guest-name-${idx}`); }}
                  className="sm:col-span-2"
                />
                <TextField id={`guest-age-${idx}`} label="Age" type="number" inputMode="numeric" min={1} max={120} value={guest.age} error={problem(`guest-age-${idx}`)} onValue={(v) => { updateOtherTraveller(idx, "age", v); clear(`guest-age-${idx}`); }} />
                <GenderPick name={`traveller ${idx + 2}`} value={guest.gender} onChange={(v) => updateOtherTraveller(idx, "gender", v)} />
              </div>
            </div>
          ))}
        </Part>

        <Part id="bf-room" title="Your room">
          <div role="radiogroup" aria-labelledby="bf-room" className="-mx-1 grid gap-1 lg:-mx-4">
            <ChoiceRow name="roomPref" value="twin" checked={roomPreference === "twin"} onSelect={() => setRoomPreference("twin")} title="Twin share" detail="Two to a room, in every stay" right="Included" />
            <ChoiceRow
              name="roomPref"
              value="single"
              checked={roomPreference === "single"}
              onSelect={() => setRoomPreference("single")}
              title="A room each"
              detail="Your own room in every stay"
              right={
                roomExtra > 0 ? (
                  <>
                    <span className="tnum block">+{rupees(roomExtra)}</span>
                    <span className="block text-sm font-normal text-ink-soft">per person</span>
                  </>
                ) : (
                  "No extra"
                )
              }
            />
          </div>
        </Part>

        <Part id="bf-ec" title="Someone we can call" note="Not on this trip. Your host calls them only if something happens.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="ec-name" label="Their name" autoComplete="off" maxLength={80} value={ecName} error={problem("ec-name")} onValue={(v) => { setEcName(v); clear("ec-name"); }} />
            <TextField id="ec-phone" label="Their phone" type="tel" inputMode="tel" autoComplete="off" maxLength={20} value={ecPhone} error={problem("ec-phone")} onValue={(v) => { setEcPhone(v); clear("ec-phone"); }} />
            <TextField id="ec-relation" label="How you know them" optional autoComplete="off" maxLength={40} value={ecRelation} onValue={setEcRelation} className="sm:col-span-2" />
          </div>
        </Part>

        {canSplit ? (
          <Part id="bf-split" title="Who pays">
            <div role="radiogroup" aria-labelledby="bf-split" className="-mx-1 grid gap-1 lg:-mx-4">
              <ChoiceRow name="paySplit" value="all" checked={!paySplit} onSelect={() => setPaySplit(false)} title="I pay for everyone" detail="One payment now" right={rupees(total)} />
              <ChoiceRow
                name="paySplit"
                value="split"
                checked={paySplit}
                onSelect={() => setPaySplit(true)}
                title="Each of us pays our share"
                detail="You pay your share now, which holds the seats. Each friend gets a link to pay theirs within 48 hours; after that, you pay what's left."
                right={
                  <>
                    <span className="tnum block">{rupees(share)}</span>
                    <span className="block text-sm font-normal text-ink-soft">each</span>
                  </>
                }
              />
            </div>
          </Part>
        ) : null}

        <Part id="bf-pay" title="Pay">
          {/* Phones see the sum here; wide screens keep it alongside. */}
          <div className="grid gap-3 lg:hidden">
            {lines}
            <p className="flex items-baseline justify-between gap-4 border-t border-paper-line/70 pt-3 text-lg font-bold text-ink">
              Total <span className="tnum">{rupees(total)}</span>
            </p>
          </div>

          <div className="field">
            <label htmlFor="b-ref">
              Referral or voucher code<span className="font-normal text-ink-muted"> (optional)</span>
            </label>
            <div className="relative">
              <input
                id="b-ref"
                name="ref"
                autoComplete="off"
                autoCapitalize="characters"
                value={ref}
                onChange={(e) => {
                  setRef(e.target.value.toUpperCase());
                  setRefApplied(false);
                }}
                className="!pr-28 uppercase"
              />
              {ref.trim().length >= 3 ? (
                <button
                  type="button"
                  disabled={refApplied}
                  onClick={() => setRefApplied(true)}
                  className={`absolute inset-y-1 right-1 inline-flex min-w-[5.5rem] items-center justify-center gap-1.5 rounded-full px-4 text-[0.9375rem] font-semibold ${refApplied ? "text-ok-paper" : "cursor-pointer bg-paper-100 text-ink hover:bg-paper-line"}`}
                >
                  {refApplied ? <><HouseIcon name="check" size={16} /> Added</> : "Add"}
                </button>
              ) : null}
            </div>
          </div>

          {trip.abroad ? (
            <div className="grid gap-2">
              <label className="check cursor-pointer !text-base" htmlFor="b-insurance">
                <input
                  id="b-insurance"
                  type="checkbox"
                  checked={insured}
                  aria-invalid={invalidField === "b-insurance" || undefined}
                  aria-describedby={invalidField === "b-insurance" ? "b-insurance-error" : undefined}
                  onChange={(e) => {
                    setInsured(e.target.checked);
                    if (e.target.checked) clear("b-insurance");
                  }}
                />
                <span>
                  <span className="text-ink">Everyone on this booking will have travel insurance with medical and evacuation cover for the whole trip</span>
                  <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">Required on trips abroad. Any visa fee is yours to pay too.</span>
                </span>
              </label>
              {problem("b-insurance") ? <FieldError id="b-insurance-error">{error}</FieldError> : null}
            </div>
          ) : null}

          <div className="grid gap-2">
            <label className="check cursor-pointer !text-base" htmlFor="b-consent">
              <input
                id="b-consent"
                type="checkbox"
                checked={termsConsent}
                aria-invalid={invalidField === "b-consent" || undefined}
                aria-describedby={invalidField === "b-consent" ? "b-consent-error" : undefined}
                onChange={(e) => {
                  setTermsConsent(e.target.checked);
                  if (e.target.checked) clear("b-consent");
                }}
              />
              <span>
                I agree to the{" "}
                <Link className="font-semibold underline underline-offset-4" href="/policies/cancellation/" target="_blank">
                  cancellation policy
                </Link>{" "}
                (full refund less a small fee up to 30 days before departure, then by how close the date is) and{" "}
                <Link className="font-semibold underline underline-offset-4" href="/terms/" target="_blank">
                  terms of service
                </Link>
                .
              </span>
            </label>
            {problem("b-consent") ? <FieldError id="b-consent-error">{error}</FieldError> : null}
          </div>

          {secondsLeft !== null ? (
            <p role="status" className="rounded-[20px] bg-honey-soft px-5 py-4 text-base text-ink">
              {secondsLeft > 0 ? (
                <>Your seats are held for <strong className="tnum font-bold">{formatTimer(secondsLeft)}</strong>. Pay before then to keep them.</>
              ) : (
                "The hold has run out. Pay again and we’ll try to hold the seats once more."
              )}
            </p>
          ) : null}
          {error && !invalidField ? <FieldError id="pay-error">{error}</FieldError> : null}

          {soldOut ? (
            <p role="status" className="rounded-[20px] bg-rose-soft px-5 py-4 text-base text-ink">
              This departure is full. Pick another date, or{" "}
              <Link className="font-semibold underline underline-offset-4" href={`/enquire/?trip=${trip.slug}`}>
                join the waitlist
              </Link>
              .
            </p>
          ) : (
            <div className="grid gap-3">
              <button
                ref={payButtonRef}
                type="submit"
                disabled={busy || notBookable || !chosen}
                aria-busy={busy}
                className="min-h-14 cursor-pointer rounded-full bg-crimson px-8 text-lg font-semibold text-white transition-colors hover:bg-crimson-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                {payLabel}
              </button>
              <p className="text-[0.9375rem] leading-snug text-ink-muted">
                {PAYMENTS_ENABLED
                  ? "UPI, cards and netbanking, through Razorpay. We never see your card."
                  : "Demo checkout: the payment is recorded and the booking confirmed, but no money is taken."}
              </p>
            </div>
          )}
        </Part>
      </form>

      {/* Alongside on wide screens: the place, then the sum. */}
      <aside aria-label="What you’re paying for" className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
        <div className="overflow-hidden rounded-[32px] bg-sky-soft">
          <div data-move={`photo:${trip.slug}`} className="relative aspect-[16/11] bg-paper-100">{photo}</div>
          <div className="relative -mt-8 grid gap-5 rounded-t-[50%_32px] bg-sky-soft px-7 pb-8 pt-8">
            <div>
              <p className="text-xl font-bold leading-tight tracking-[-0.02em] text-ink"><PlaceName title={trip.name} moveId={trip.slug} /></p>
              {chosen ? (
                <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-soft">
                  {when}
                  <br />
                  {trip.own ? "You make your own way there" : `From ${chosen.o.pickup}`}
                </p>
              ) : null}
            </div>
            {lines}
            <p className="flex items-baseline justify-between gap-4 border-t border-ink/15 pt-4 text-xl font-bold text-ink">
              Total <span key={total} className="oxd-price-tick tnum">{rupees(total)}</span>
            </p>
            <p className="text-[0.9375rem] leading-snug text-ink-soft">{POLICY_SUMMARY}</p>
          </div>
        </div>
      </aside>

      {/* Phones: the total and the button stay in reach until the real one is on screen. */}
      {chosen && !soldOut ? (
        <div
          data-away={payButtonInView ? "true" : "false"}
          aria-hidden={payButtonInView || undefined}
          inert={payButtonInView || undefined}
          className="oxd-paybar fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 bg-paper-0 px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5 shadow-[0_-6px_24px_rgb(39_38_45/0.1)] md:px-8 lg:hidden"
        >
          <p className="min-w-0 leading-tight">
            <span key={total} className="oxd-price-tick tnum block text-xl font-bold tracking-[-0.02em] text-ink">{rupees(total)}</span>
            <span className="block text-sm text-ink-muted">for {t === 1 ? "one person" : `${forWhom} people`}</span>
          </p>
          <button
            type="button"
            disabled={busy || notBookable}
            onClick={() => formRef.current?.requestSubmit()}
            className="min-h-12 min-w-[9rem] flex-none cursor-pointer rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "One moment…" : !user ? "Sign in to pay" : "Pay"}
          </button>
        </div>
      ) : null}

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

function SumLine({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-soft">{k}</dt>
      <dd className="tnum flex-none font-semibold text-ink">{v}</dd>
    </div>
  );
}

/** Saved travellers keep an age or a date of birth; the form asks for an age. */
function ageOf(saved: string | null | undefined): string {
  const v = saved?.trim() ?? "";
  if (/^\d{1,3}$/.test(v)) return v;
  const born = /^\d{4}-\d{2}-\d{2}/.test(v) ? Date.parse(v.slice(0, 10)) : NaN;
  return Number.isFinite(born) ? String(Math.floor((Date.now() - born) / 31_557_600_000)) : "";
}
