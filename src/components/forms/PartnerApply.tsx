"use client";

import { ConsentCheck } from "@/components/legal/ConsentCheck";
import { useId, useState, type FormEvent } from "react";
import { submitInquiry, guestMessage } from "@/lib/client-api";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { toast } from "sonner";
import { useFormCheck } from "@/lib/form-check";

export interface PartnerFormProps {
  categories: string[];
  places: string[];
}

/** Partner / business application: lands in the admin review queue (kind PARTNER). */
export function PartnerApply({ categories, places }: PartnerFormProps) {
  const uid = useId();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const formCheck = useFormCheck();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!formCheck.check(e.currentTarget)) return;
    if (state === "sending") return;
    setError(null);
    setState("sending");
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    try {
      await submitInquiry({
        kind: "PARTNER",
        name: g("contact"),
        phone: g("phone"),
        email: g("email"),
        subject: g("business"),
        company_website: g("company_website"),
        payload: {
          businessName: g("business"),
          category: g("category"),
          city: g("city"),
          website: g("website") || undefined,
          instagram: g("instagram") || undefined,
          contactRole: g("role") || undefined,
          capacity: g("capacity") || undefined,
          message: g("about") || undefined,
        },
      });
      setState("sent");
      toast.success("Application sent", { description: "We reply within seven business days." });
    } catch (err) {
      setState("idle");
      const msg = guestMessage(err, "That didn't go through. Try again.");
      setError(msg);
      toast.error("Your application wasn't sent", { description: `${msg} What you typed is still here.` });
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="grid gap-4 rounded-3xl border border-paper-line bg-paper-50 p-8">
        <Icon name="check" size={22} className="text-brass" />
        <p className="font-[family-name:var(--font-display)] text-[1.75rem] font-light leading-tight">Thank you. It&rsquo;s with the team.</p>
        <p className="text-ink-muted">We review every application carefully and reply within seven business days. We may ask for a few photographs or a visit.</p>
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
        <div className="field"><label htmlFor={`${uid}-b`}>Business name</label><input id={`${uid}-b`} name="business" required maxLength={120} /></div>
        <div className="field"><label htmlFor={`${uid}-c`}>Category</label><select id={`${uid}-c`} name="category" required defaultValue=""><option value="" disabled>Choose</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="field sm:col-span-2"><label htmlFor={`${uid}-ci`}>City or area</label><select id={`${uid}-ci`} name="city" required defaultValue=""><option value="" disabled>Choose</option>{places.map((p) => <option key={p}>{p}</option>)}<option>Other</option></select></div>
        <div className="field"><label htmlFor={`${uid}-n`}>Contact name</label><input id={`${uid}-n`} name="contact" autoComplete="name" required minLength={2} /></div>
        <div className="field"><label htmlFor={`${uid}-r`}>Your role <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label><input id={`${uid}-r`} name="role" placeholder="Owner, manager…" /></div>
        <div className="field"><label htmlFor={`${uid}-p`}>Phone (with country code)</label><input id={`${uid}-p`} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" required /></div>
        <div className="field"><label htmlFor={`${uid}-e`}>Email</label><input id={`${uid}-e`} name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor={`${uid}-w`}>Website <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label><input id={`${uid}-w`} name="website" type="url" placeholder="https://" /></div>
        <div className="field"><label htmlFor={`${uid}-i`}>Instagram <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label><input id={`${uid}-i`} name="instagram" placeholder="@handle" /></div>
        <div className="field sm:col-span-2"><label htmlFor={`${uid}-cap`}>How many guests can you host at once? <span className="font-normal normal-case tracking-normal opacity-70">(optional)</span></label><input id={`${uid}-cap`} name="capacity" placeholder="e.g. 12 rooms, or a group of 20" /></div>
        <div className="field sm:col-span-2"><label htmlFor={`${uid}-a`}>In a line or two, what makes your place good?</label><textarea id={`${uid}-a`} name="about" rows={4} maxLength={1200} /></div>
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 text-[0.9375rem]">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-terracotta" />
          {error}
        </p>
      ) : null}
      <ConsentCheck />
      {formCheck.error ? (
        <p role="alert" className="text-[0.8125rem] text-crimson">{formCheck.error}</p>
      ) : null}
      <button type="submit" disabled={state === "sending"} aria-busy={state === "sending"} className="btn btn-primary-paper min-w-44 justify-self-start">
        {state === "sending" ? <Spinner size={14} /> : null}
        {state === "sending" ? "Sending" : "Send for review"}
      </button>
    </form>
  );
}
