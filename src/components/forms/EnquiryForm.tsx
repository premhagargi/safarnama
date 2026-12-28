"use client";

import { ConsentCheck } from "@/components/legal/ConsentCheck";
import { useEffect, useId, useState, type FormEvent } from "react";
import { ORIGINS } from "@/data/origins";
import { ApiError, getReferral, submitInquiry, guestMessage } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";
import { useOrigin } from "@/components/origin/OriginContext";
import { useSession } from "@/lib/scout-session";
import { originName } from "@/data/origins";
import { Spinner } from "@/components/ui/Spinner";

type Field = "name" | "phone" | "email";

/** Quick checks so a mistake shows next to its field before anything is sent; the server checks the number properly. */
function checkEnquiry(name: string, phone: string, email: string): { field: Field; message: string } | null {
  if (name.length < 2) return { field: "name", message: "Tell us your name, so the team knows who to ask for." };
  if (!phone) return { field: "phone", message: "Add a phone number. The team calls or messages you on it." };
  const digits = phone.replace(/\D/g, "").length;
  if (digits < 8 || digits > 15) return { field: "phone", message: "That number doesn't look right. Include the country code, like +91 98765 43210." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { field: "email", message: "That email doesn't look complete. Check it, or leave it empty." };
  return null;
}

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
  const [fieldError, setFieldError] = useState<{ field: Field; message: string } | null>(null);
  const [trip, setTrip] = useState(tripSlug ?? "");
  const [ref, setRef] = useState<string | null>(null);
  const [cityValue, setCityValue] = useState<string>(() => originName(origin));

  useEffect(() => {
    setCityValue(originName(origin));
  }, [origin]);

  useEffect(() => setRef(getReferral()), []);

  const night = tone === "night";
  const invalid = (field: Field) => ({
    "aria-invalid": fieldError?.field === field || undefined,
    "aria-describedby": fieldError?.field === field ? `${uid}-${field}-error` : undefined,
  });
  const errorFor = (field: Field) =>
    fieldError?.field === field ? (
      <p id={`${uid}-${field}-error`} role="alert" className={`text-[0.875rem] ${night ? "text-ivory" : "text-crimson"}`}>
        {fieldError.message}
      </p>
    ) : null;
  const muted = night ? "text-ivory-muted" : "text-ink-muted";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    setError(null);
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const problem = checkEnquiry(get("name"), get("phone"), get("email"));
    setFieldError(problem);
    if (problem) {
      document.getElementById(`${uid}-${problem.field}`)?.focus();
      return;
    }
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
      toast.success("Enquiry sent", { description: "The team will get back to you, usually within a day." });
    } catch (err) {
      setState("idle");
      const msg = guestMessage(err, "That didn't go through. Try again.");
      // The server's number check is stricter than ours: put its answer next to the phone box.
      if (err instanceof ApiError && err.status === 400 && /phone/i.test(msg)) {
        setFieldError({ field: "phone", message: msg });
        document.getElementById(`${uid}-phone`)?.focus();
        return;
      }
      setError(msg);
      toast.error("Your enquiry wasn't sent", { description: `${msg} What you typed is still here.` });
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
    <form id={id} onSubmit={onSubmit} onChange={() => fieldError && setFieldError(null)} className="grid gap-5" noValidate>
      {/* Honeypot: hidden from people, irresistible to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${uid}-hp`}>Company website</label>
        <input id={`${uid}-hp`} name="company_website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`grid gap-5 sm:grid-cols-2 ${night ? "surface-night" : ""}`}>
        <div className="field">
          <label htmlFor={`${uid}-name`}>Your name</label>
          <input id={`${uid}-name`} name="name" autoComplete="name" defaultValue={me?.name ?? ""} maxLength={120} {...invalid("name")} />
          {errorFor("name")}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-phone`}>Phone (with country code)</label>
          <input id={`${uid}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={me?.phone ?? ""} placeholder="+91 98765 43210" {...invalid("phone")} />
          {errorFor("phone")}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-email`}>Email <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label>
          <input id={`${uid}-email`} name="email" type="email" autoComplete="email" defaultValue={me?.email ?? ""} maxLength={160} {...invalid("email")} />
          {errorFor("email")}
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
        <p role="alert" className={`flex items-start gap-2 text-[0.9375rem] ${night ? "text-ivory" : "text-ink"}`}>
          <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-terracotta" />
          {error}
        </p>
      ) : null}

      <ConsentCheck />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <button type="submit" disabled={state === "sending"} aria-busy={state === "sending"} className={`btn min-w-44 ${night ? "btn-primary-night" : "btn-primary-paper"}`}>
          {state === "sending" ? <Spinner size={14} /> : null}
          {state === "sending" ? "Sending" : "Send enquiry"}
        </button>
        <p className={`text-[0.8125rem] ${muted}`}>
          We use your details to answer this enquiry.
          {ref ? " A Scout who shared this site with you will be credited." : ""}
        </p>
      </div>
    </form>
  );
}
