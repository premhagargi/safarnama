"use client";

import { useCallback, useState } from "react";
import { CONSENT_MISSING } from "@/components/legal/ConsentCheck";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The field's own label, without "(optional…)" notes, for use inside a sentence. */
function labelOf(el: Control): string {
  const label = el.labels?.[0];
  const text = (label?.cloneNode(true) as HTMLElement | undefined) ?? null;
  text?.querySelectorAll("span").forEach((s) => s.remove());
  const words = (text?.textContent ?? el.getAttribute("aria-label") ?? el.name ?? "").replace(/\s+/g, " ").trim();
  return words ? words.charAt(0).toLowerCase() + words.slice(1) : "this field";
}

/** A plain sentence for the first thing the browser says is wrong with a field. */
export function problemWith(el: Control): string {
  const v = el.validity;
  if (el instanceof HTMLInputElement && el.type === "checkbox") {
    return el.name === "consent" ? CONSENT_MISSING : "Tick the box to go on.";
  }
  if (v.valueMissing) return el instanceof HTMLSelectElement ? `Choose your ${labelOf(el)}.` : `Fill in your ${labelOf(el)}.`;
  if (v.typeMismatch && el instanceof HTMLInputElement && el.type === "email") return "That email doesn't look complete. Check it, like name@gmail.com.";
  if (v.typeMismatch && el instanceof HTMLInputElement && el.type === "url") return "That web address doesn't look complete. Start it with https://.";
  if (v.tooShort) return `Your ${labelOf(el)} looks too short. Check it and try again.`;
  return `Check your ${labelOf(el)} and try again.`;
}

const controls = (form: HTMLFormElement) =>
  Array.from(form.elements).filter(
    (el): el is Control => el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement
  );

/**
 * Checks a form marked `noValidate` the way the browser would, but answers in the
 * site's own words: the first field to fix gets a red outline and focus, and one
 * plain sentence comes back to show next to the button. Fields fixed clear as they change.
 */
export function useFormCheck() {
  const [error, setError] = useState<string | null>(null);

  const check = useCallback((form: HTMLFormElement): boolean => {
    const all = controls(form);
    all.forEach((el) => el.removeAttribute("aria-invalid"));
    const first = all.find((el) => el.willValidate && !el.checkValidity());
    if (!first) {
      setError(null);
      return true;
    }
    first.setAttribute("aria-invalid", "true");
    first.focus();
    setError(problemWith(first));
    return false;
  }, []);

  const clear = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    const el = e.target as Element;
    if (el.getAttribute("aria-invalid") === "true") {
      el.removeAttribute("aria-invalid");
      setError(null);
    }
  }, []);

  return { error, check, clear };
}
