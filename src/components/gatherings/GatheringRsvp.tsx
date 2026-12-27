"use client";

import { ConsentCheck, CONSENT_MISSING, hasConsent } from "@/components/legal/ConsentCheck";
import { useEffect, useId, useState } from "react";
import { getReferral, submitInquiry, guestMessage } from "@/lib/client-api";
import { useOrigin } from "@/components/origin/OriginContext";
import { ORIGINS } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";

type Option = { slug: string; title: string };

/**
 * "Request a seat" for a Gathering. Posts a LEAD to /api/inquiries with
 * payload.source = "gathering_rsvp", so requests land in the existing admin
 * inbox alongside every other lead. No new backend.
 */
export function GatheringRsvp({ options }: { options: Option[] }) {
  const id = useId();
  const { origin } = useOrigin();
  const [gathering, setGathering] = useState(options[0]?.slug ?? "");
  const [city, setCity] = useState<OriginCity>(origin);
  const [party, setParty] = useState("1");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setCity(origin), [origin]);

  // Cards on the page link to #rsvp-<slug> to preselect a format.
  useEffect(() => {
    const pick = () => {
      const m = window.location.hash.match(/^#rsvp-(.+)$/);
      if (m && options.some((o) => o.slug === m[1])) setGathering(m[1]);
    };
    // Smooth-scroll uses history.pushState (no hashchange), so read the clicked link too.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#rsvp-"]');
      const slug = a?.getAttribute("href")?.slice(6);
      if (slug && options.some((o) => o.slug === slug)) setGathering(slug);
    };
    pick();
    window.addEventListener("hashchange", pick);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", pick);
      document.removeEventListener("click", onClick);
    };
  }, [options]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") || "").trim();
    const phone = String(f.get("phone") || "").trim();
    const email = String(f.get("email") || "").trim();
    if (state === "sending") return;
    const form = e.currentTarget;
    const stop = (message: string, field?: string) => {
      setError(message);
      if (field) form.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
    };
    if (name.length < 2) return stop("Tell us your name, so we know who's coming.", "name");
    if (phone.replace(/\D/g, "").length < 8) return stop("Add your phone or WhatsApp number with its country code. We confirm seats there.", "phone");
    if (!hasConsent(form)) return stop(CONSENT_MISSING);
    const chosen = options.find((o) => o.slug === gathering);

    setState("sending");
    setError(null);
    try {
      await submitInquiry({
        kind: "LEAD",
        name,
        phone,
        email: email || undefined,
        subject: `RSVP · ${chosen?.title ?? gathering}`,
        referralCode: getReferral() ?? undefined,
        company_website: String(f.get("company_website") || ""),
        payload: {
          source: "gathering_rsvp",
          city,
          whatsapp: phone,
          destinationWishlist: chosen?.title ?? gathering,
          travelStyle: `Party of ${party}`,
        },
      });
      setState("sent");
      toast.success("Seat requested", { description: "We'll confirm on WhatsApp, usually within a day." });
    } catch (err) {
      const msg = guestMessage(err, "That didn't go through. Try again.");
      setError(msg);
      toast.error("Your seat request wasn't sent", { description: msg });
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="grid gap-4 py-6">
        <p className="t-meta text-champagne">Request received</p>
        <p className="font-[family-name:var(--font-display)] text-[2rem] font-extralight leading-tight">
          Your name is on the list.
        </p>
        <p className="text-ivory-muted">
          We confirm seats personally, usually within a day, on WhatsApp. If the evening is full, you are first in
          line for the next one.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <div className="field">
        <label htmlFor={`${id}-g`}>The evening</label>
        <select id={`${id}-g`} value={gathering} onChange={(e) => setGathering(e.target.value)}>
          {options.map((o) => (
            <option key={o.slug} value={o.slug}>
              {o.title}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="field">
          <label htmlFor={`${id}-n`}>Your name</label>
          <input id={`${id}-n`} name="name" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor={`${id}-p`}>Phone / WhatsApp</label>
          <input id={`${id}-p`} name="phone" type="tel" autoComplete="tel" placeholder="+91" required />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-[1.4fr_1fr_0.8fr]">
        <div className="field">
          <label htmlFor={`${id}-e`}>Email (optional)</label>
          <input id={`${id}-e`} name="email" type="email" autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-c`}>City</label>
          <select id={`${id}-c`} value={city} onChange={(e) => setCity(e.target.value as OriginCity)}>
            {ORIGINS.map((o) => (
              <option key={o.slug} value={o.slug}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-s`}>Seats</label>
          <select id={`${id}-s`} value={party} onChange={(e) => setParty(e.target.value)}>
            <option value="1">Just me</option>
            <option value="2">Me + 1</option>
          </select>
        </div>
      </div>
      {/* Honeypot */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Company website
          <input name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-[0.9375rem] text-terracotta">
          {error}
        </p>
      )}
      <ConsentCheck />
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button type="submit" disabled={state === "sending"} aria-busy={state === "sending"} className="btn btn-primary-night min-w-40">
          {state === "sending" ? <Spinner size={14} /> : null}
          {state === "sending" ? "Sending" : "Request a seat"}
        </button>
        <p className="text-[0.8125rem] text-ivory-muted">Seats are confirmed personally. No payment now.</p>
      </div>
    </form>
  );
}
