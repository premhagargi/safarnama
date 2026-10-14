"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { ORIGINS } from "@/data/origins";

/**
 * The details unlock (plan §4, "Saving details before the full page").
 *
 * Production behaviour: the form creates a Lead, sets a signed cookie and
 * the server renders the unlocked half. That needs the backend, so in this
 * static build:
 *   - the form is shown exactly as designed, but its submit is disabled;
 *   - a separate, clearly-labelled "Preview the unlocked page" control lets
 *     reviewers see the unlocked layout. It collects nothing.
 * The server-rendered HTML contains only the public half — the same thing
 * Google and a first-time visitor will see in production.
 */
type Ctx = { unlocked: boolean; setUnlocked: (v: boolean) => void };
const UnlockCtx = createContext<Ctx>({ unlocked: false, setUnlocked: () => {} });

export function UnlockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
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

export function UnlockPanel({ tripName }: { tripName: string }) {
  const { unlocked, setUnlocked } = useUnlock();

  if (unlocked) {
    return (
      <div id="unlock" className="flex flex-col gap-4 border border-ok-paper/40 bg-paper-0 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex items-center gap-3 text-[0.9375rem]">
          <Icon name="unlock" size={18} className="text-ok-paper" />
          <span>
            <strong className="font-semibold">Unlocked view (preview).</strong> In production this opens after saving your details once.
          </span>
        </p>
        <button type="button" className="btn btn-ghost-paper" onClick={() => setUnlocked(false)}>
          Show public view
        </button>
      </div>
    );
  }

  return (
    <section id="unlock" aria-labelledby="unlock-title" className="frame frame--paper relative border border-paper-line bg-paper-0 p-6 sm:p-10">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
        <div className="grid content-start gap-4">
          <p className="t-meta text-brass">
            <Icon name="lock" size={14} className="mr-2 inline -translate-y-px" />
            The full plan
          </p>
          <h2 id="unlock-title" className="t-heading-l">
            See the full plan
          </h2>
          <p className="text-ink-muted">Day-by-day timings, hotels, every date and exact prices for {tripName}.</p>
          <p className="text-[0.875rem] text-ink-muted">
            We ask so we can send you the plan and answer questions about this trip. You’re asked once per device, never again once you’ve booked.
          </p>
        </div>
        <div className="grid gap-5">
          <form className="grid gap-5" aria-describedby="unlock-note" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="field">
                <label htmlFor="u-name">Your name</label>
                <input id="u-name" name="name" autoComplete="name" />
              </div>
              <div className="field">
                <label htmlFor="u-phone">Phone number</label>
                <input id="u-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" />
              </div>
              <div className="field sm:col-span-2">
                <label htmlFor="u-city">Your city</label>
                <select id="u-city" name="city" defaultValue="">
                  <option value="" disabled>
                    Choose
                  </option>
                  {ORIGINS.map((o) => (
                    <option key={o.slug}>{o.name}</option>
                  ))}
                  <option>Somewhere else</option>
                </select>
              </div>
            </div>
            <label className="check" htmlFor="u-consent">
              <input id="u-consent" type="checkbox" name="consent" />
              <span>ONEX may contact me about this trip.</span>
            </label>
            <label className="check" htmlFor="u-wa">
              <input id="u-wa" type="checkbox" name="whatsapp" />
              <span>
                Send me trip updates on WhatsApp. <span className="text-ink-muted">(optional — not needed to unlock)</span>
              </span>
            </label>
            <button type="submit" disabled className="btn btn-primary-paper justify-self-start">
              Show the full plan
            </button>
          </form>
          <div id="unlock-note" className="grid gap-3 border-t border-dashed border-paper-line pt-5">
            <p className="flex items-start gap-2 text-[0.8125rem] text-ink-muted">
              <span className="ph-tag mt-0.5">Preview</span>
              <span>Saving details opens at launch. Nothing typed here is sent or saved.</span>
            </p>
            <button type="button" onClick={() => setUnlocked(true)} className="link-arrow justify-self-start text-brass">
              Preview the unlocked page <Icon name="unlock" size={15} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
