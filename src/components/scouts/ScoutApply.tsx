"use client";

import { ConsentCheck } from "@/components/legal/ConsentCheck";
import { useId, useState, type FormEvent } from "react";
import { ORIGINS } from "@/data/origins";
import { submitInquiry, guestMessage } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";
import { useFormCheck } from "@/lib/form-check";

const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate", "Recently graduated"];

/** Scout application: lands in the admin's review queue (kind SCOUT). */
export function ScoutApply() {
  const uid = useId();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const formCheck = useFormCheck();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formCheck.check(e.currentTarget)) return;
    setError(null);
    setState("sending");
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    try {
      await submitInquiry({
        kind: "SCOUT",
        name: g("name"),
        phone: g("phone"),
        email: g("email"),
        company_website: g("company_website"),
        payload: { college: g("college"), year: g("year"), city: g("city"), instagram: g("instagram") || undefined, why: g("why") || undefined },
      });
      setState("sent");
      toast.success("Application submitted", { description: "We review every application and will send your access code." });
    } catch (err) {
      setState("idle");
      const msg = guestMessage(err, "That didn't go through. Try again.");
      setError(msg);
      toast.error("Your application wasn't sent", { description: msg });
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="grid gap-4 rounded-3xl border border-paper-line bg-paper-50 p-8">
        <Icon name="check" size={22} className="text-crimson" />
        <p className="font-[family-name:var(--font-display)] text-[1.75rem] font-light leading-tight text-ink">Application received.</p>
        <p className="text-ink-muted">We review every one. If it&rsquo;s a yes, the team will send you a temporary password to enter the trail.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} onChange={formCheck.clear} noValidate className="grid gap-5">
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${uid}-hp`}>Company website</label>
        <input id={`${uid}-hp`} name="company_website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="field"><label htmlFor={`${uid}-n`}>Full name</label><input id={`${uid}-n`} name="name" autoComplete="name" required minLength={2} /></div>
        <div className="field"><label htmlFor={`${uid}-p`}>Phone (with country code)</label><input id={`${uid}-p`} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" required /></div>
        <div className="field sm:col-span-2"><label htmlFor={`${uid}-e`}>Email</label><input id={`${uid}-e`} name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor={`${uid}-c`}>College</label><input id={`${uid}-c`} name="college" required /></div>
        <div className="field"><label htmlFor={`${uid}-y`}>Year</label><select id={`${uid}-y`} name="year" required defaultValue=""><option value="" disabled>Choose</option>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></div>
        <div className="field"><label htmlFor={`${uid}-ci`}>City</label><select id={`${uid}-ci`} name="city" required defaultValue=""><option value="" disabled>Choose</option>{ORIGINS.map((o) => <option key={o.slug}>{o.name}</option>)}<option>Somewhere else</option></select></div>
        <div className="field"><label htmlFor={`${uid}-i`}>Instagram <span className="font-normal normal-case tracking-normal opacity-60">(optional)</span></label><input id={`${uid}-i`} name="instagram" placeholder="@handle" /></div>
        <div className="field sm:col-span-2"><label htmlFor={`${uid}-w`}>Why you? <span className="font-normal normal-case tracking-normal opacity-60">(optional, a couple of lines)</span></label><textarea id={`${uid}-w`} name="why" rows={3} maxLength={1200} /></div>
      </div>
      {error ? <p role="alert" className="text-[0.9375rem] text-crimson-deep">{error}</p> : null}
      <ConsentCheck />
      {formCheck.error ? <p role="alert" className="text-[0.8125rem] text-crimson">{formCheck.error}</p> : null}
      <button type="submit" disabled={state === "sending"} className="btn btn-crimson justify-self-start">{state === "sending" ? "Sending…" : "Apply to be a Scout"}</button>
    </form>
  );
}
