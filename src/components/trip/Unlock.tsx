"use client";

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { ORIGINS } from "@/data/origins";
import { ApiError, getReferral, submitInquiry } from "@/lib/client-api";
import { toast } from "sonner";

/**
 * The details unlock ("save your details before the full page").
 *
 * Submitting the form creates a LEAD in the inquiry inbox (credited to the
 * Scout whose link brought the visitor, if any) and unlocks the full plan.
 * It is remembered on this device, so a visitor is asked once, not on every
 * trip. The server-rendered HTML still carries only the public half — the
 * same thing a first-time visitor and a search engine see.
 */
const KEY = "onex.unlocked";

type Ctx = { unlocked: boolean; setUnlocked: (v: boolean) => void };
const UnlockCtx = createContext<Ctx>({ unlocked: false, setUnlocked: () => {} });

export function UnlockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setU] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) === "1") setU(true);
    } catch {
      /* storage unavailable: stay locked until they submit */
    }
  }, []);

  const setUnlocked = (v: boolean) => {
    setU(v);
    try {
      if (v) window.localStorage.setItem(KEY, "1");
      else window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  };

  return <UnlockCtx.Provider value={{ unlocked, setUnlocked }}>{children}</UnlockCtx.Provider>;
}

export const useUnlock = () => useContext(UnlockCtx);

/** Renders `locked` until unlocked, then `children`. */
export function Lockable({ locked, children }: { locked: ReactNode; children: ReactNode }) {
  const { unlocked } = useUnlock();
  return <>{unlocked ? children : locked}</>;
}

/** Small inline prompt used inside locked sections. */
export function LockedHint({ text }: { text: string }) {
  return (
    <a href="#unlock" className="mt-5 flex items-center gap-3 border border-dashed border-paper-line bg-paper-0 px-4 py-3 text-[0.875rem] text-ink-muted hover:border-ink hover:text-ink">
      <Icon name="lock" size={16} className="flex-none text-brass" />
      <span>{text}</span>
      <Icon name="arrowDown" size={16} className="ml-auto flex-none" />
    </a>
  );
}

export function UnlockPanel({ tripName, tripSlug }: { tripName: string; tripSlug?: string }) {
  const { unlocked, setUnlocked } = useUnlock();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (unlocked) {
    return (
      <div id="unlock" className="flex flex-col gap-4 rounded-3xl border border-ok-paper/40 bg-paper-0 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex items-center gap-3 text-[0.9375rem]">
          <Icon name="unlock" size={18} className="text-ok-paper" />
          <span>
            <strong className="font-semibold">Full plan unlocked.</strong> Day-by-day timings, stays, and every date and price are visible below.
          </span>
        </p>
        <button type="button" className="btn btn-ghost-paper" onClick={() => setUnlocked(false)}>
          Hide full plan
        </button>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    setBusy(true);
    try {
      await submitInquiry({
        kind: "LEAD",
        name: get("name"),
        phone: get("phone"),
        subject: tripSlug,
        referralCode: getReferral() ?? undefined,
        company_website: get("company_website"),
        payload: {
          city: get("city") || undefined,
          tripSlug,
          whatsapp: f.get("whatsapp") === "on",
          source: "unlock",
        },
      });
      setUnlocked(true);
      toast.success("Full Itinerary Unlocked", { description: "Day-by-day timings and stay details are now visible." });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      setError(msg);
      toast.error("Unlock Failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="unlock" aria-labelledby="unlock-title" className="frame frame--paper relative rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-10">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
        <div className="grid content-start gap-4">
          <p className="t-meta text-brass">
            <Icon name="lock" size={14} className="mr-2 inline -translate-y-px" />
            The full plan
          </p>
          <h2 id="unlock-title" className="t-heading-l">
            See the full plan
          </h2>
          <p className="text-ink-muted">Day-by-day timings, stays, every date and exact prices for {tripName}.</p>
          <p className="text-[0.875rem] text-ink-muted">
            We ask so we can send you the plan and answer questions about this trip. You&rsquo;re asked once on this device, not on every trip.
          </p>
        </div>
        <div className="grid gap-5">
          <form className="grid gap-5" aria-describedby="unlock-note" onSubmit={onSubmit}>
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="u-hp">Company website</label>
              <input id="u-hp" name="company_website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="field">
                <label htmlFor="u-name">Your name</label>
                <input id="u-name" name="name" autoComplete="name" required minLength={2} />
              </div>
              <div className="field">
                <label htmlFor="u-phone">Phone (with country code)</label>
                <input id="u-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" required />
              </div>
              <div className="field sm:col-span-2">
                <label htmlFor="u-city">Your city</label>
                <select id="u-city" name="city" defaultValue="">
                  <option value="">Choose</option>
                  {ORIGINS.map((o) => (
                    <option key={o.slug}>{o.name}</option>
                  ))}
                  <option>Somewhere else</option>
                </select>
              </div>
            </div>
            <label className="check" htmlFor="u-wa">
              <input id="u-wa" type="checkbox" name="whatsapp" />
              <span>
                Send me trip updates on WhatsApp. <span className="text-ink-muted">(optional, not needed to unlock)</span>
              </span>
            </label>
            {error ? (
              <p role="alert" className="border-l-2 border-terracotta pl-3 text-[0.9375rem]">
                {error}
              </p>
            ) : null}
            <button type="submit" disabled={busy} className="btn btn-primary-paper justify-self-start">
              {busy ? "One moment…" : "Show the full plan"}
            </button>
          </form>
          <div id="unlock-note" className="flex items-center gap-2 border-t border-dashed border-paper-line pt-4 text-[0.8125rem] text-ink-muted">
            <Icon name="check" size={14} className="text-brass" />
            <span>Instant access · We use your details to follow up on this trip, and nothing else</span>
          </div>
        </div>
      </div>
    </section>
  );
}
