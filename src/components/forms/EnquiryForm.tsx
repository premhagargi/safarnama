"use client";

import { ConsentCheck } from "@/components/legal/ConsentCheck";
import { useEffect, useId, useState, type FormEvent } from "react";
import { ORIGINS } from "@/data/origins";
import { ApiError, getReferral, submitInquiry } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";
import { useOrigin } from "@/components/origin/OriginContext";
import { useSession } from "@/lib/scout-session";
import { originName } from "@/data/origins";

type Tone = "paper" | "night";

/** Trimmed lists, supplied by the server so the full trip data never ships to the browser. */
export interface EnquiryTrip { slug: string; name: string; days: number }
export interface EnquiryPlace { slug: string; city: string }

/**
 * The enquiry form. Posts to /api/inquiries (kind TRIP when a trip is named,
 * otherwise LEAD), attaches the remembered Scout code if one exists, and
 * says plainly what happens next. No pop-ups, no countdowns, no pressure.
 */
export function EnquiryForm({
  tone = "paper",
  tripSlug,
  id = "enquiry",
  defaultInterest = "",
  trips,
  places,
}: {
  tone?: Tone;
  tripSlug?: string;
  id?: string;
  defaultInterest?: string;
  trips: EnquiryTrip[];
  places: EnquiryPlace[];
}) {
  const uid = useId();
  const { origin } = useOrigin();
  const { me } = useSession();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [trip, setTrip] = useState(tripSlug ?? "");
  const [ref, setRef] = useState<string | null>(null);
  const [cityValue, setCityValue] = useState<string>(() => originName(origin));

  useEffect(() => {
    setCityValue(originName(origin));
  }, [origin]);

  useEffect(() => setRef(getReferral()), []);

  const night = tone === "night";
  const muted = night ? "text-ivory-muted" : "text-ink-muted";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    setState("sending");
    try {
      const chosenTrip = get("trip");
      await submitInquiry({
        kind: chosenTrip ? "TRIP" : "LEAD",
        name: get("name"),
        phone: get("phone"),
        email: get("email") || undefined,
        subject: chosenTrip || get("interest") || undefined,
        referralCode: ref ?? undefined,
        company_website: get("company_website"),
        payload: {
          tripSlug: chosenTrip || undefined,
          city: get("city") || undefined,
          travellers: get("travellers") ? Number(get("travellers")) : undefined,
          message: get("message") || undefined,
          source: id,
          ...(get("interest") ? { interest: get("interest") } : {}),
        },
      });
      setState("sent");
      toast.success("Thanks, we have your enquiry", { description: "The team will get back to you by email or phone." });
    } catch (err) {
      setState("idle");
      const msg = err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      setError(msg);
      toast.error("Submission failed", { description: msg });
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className={`grid gap-4 border p-8 ${night ? "border-night-line bg-night-800" : "border-paper-line bg-paper-0"}`}>
        <Icon name="check" size={22} className={night ? "text-champagne" : "text-brass"} />
        <p className="font-[family-name:var(--font-display)] text-[1.75rem] font-light leading-tight">Thank you. We have it.</p>
        <p className={muted}>
          Someone on the team will reach out on the number you gave us, usually within a day. If you gave an email, a copy of what you asked is on its way too.
        </p>
      </div>
    );
  }

  return (
    <form id={id} onSubmit={onSubmit} className="grid gap-5" noValidate={false}>
      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${uid}-hp`}>Company website</label>
        <input id={`${uid}-hp`} name="company_website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`grid gap-5 sm:grid-cols-2 ${night ? "surface-night" : ""}`}>
        <div className="field">
          <label htmlFor={`${uid}-name`}>Your name</label>
          <input id={`${uid}-name`} name="name" autoComplete="name" defaultValue={me?.name ?? ""} required minLength={2} maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-phone`}>Phone (with country code)</label>
          <input id={`${uid}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={me?.phone ?? ""} placeholder="+91 98765 43210" required />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-email`}>Email <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label>
          <input id={`${uid}-email`} name="email" type="email" autoComplete="email" defaultValue={me?.email ?? ""} maxLength={160} />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-city`}>Leaving from</label>
          <select id={`${uid}-city`} name="city" value={cityValue} onChange={(e) => setCityValue(e.target.value)}>
            <option value="">Not sure yet</option>
            {ORIGINS.map((o) => (
              <option key={o.slug} value={o.name}>
                {o.name}
              </option>
            ))}
            <option value="Somewhere else">Somewhere else</option>
          </select>
        </div>

        <div className="field sm:col-span-2">
          <label htmlFor={`${uid}-trip`}>Which trip?</label>
          <select id={`${uid}-trip`} name="trip" value={trip} onChange={(e) => setTrip(e.target.value)}>
            <option value="">I&rsquo;m still deciding</option>
            {trips.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name} · {t.days} days
              </option>
            ))}
          </select>
        </div>

        {!trip ? (
          <div className="field sm:col-span-2">
            <label htmlFor={`${uid}-interest`}>Drawn to</label>
            <select id={`${uid}-interest`} name="interest" defaultValue={defaultInterest}>
              <option value="">Anywhere</option>
              {places.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.city}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="field">
            <label htmlFor={`${uid}-trav`}>Travellers</label>
            <input id={`${uid}-trav`} name="travellers" type="number" min={1} max={20} defaultValue={2} />
          </div>
        )}

        <div className="field sm:col-span-2">
          <label htmlFor={`${uid}-msg`}>Anything we should know <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label>
          <textarea id={`${uid}-msg`} name="message" rows={3} maxLength={1200} placeholder="Dates you have in mind, who is travelling, anything about food or pace." />
        </div>
      </div>

      {error ? (
        <p role="alert" className={`border-l-2 pl-3 text-[0.9375rem] ${night ? "border-terracotta text-ivory" : "border-terracotta text-ink"}`}>
          {error}
        </p>
      ) : null}

      <ConsentCheck />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <button type="submit" disabled={state === "sending"} className={`btn ${night ? "btn-primary-night" : "btn-primary-paper"}`}>
          {state === "sending" ? "Sending…" : "Send enquiry"}
        </button>
        <p className={`text-[0.8125rem] ${muted}`}>
          We use your details to answer this enquiry.
          {ref ? " A Scout who shared this site with you will be credited." : ""}
        </p>
      </div>
    </form>
  );
}
