import Link from "next/link";

/** The tick every form that takes contact details carries. Never ticked for you. */
export function ConsentCheck({ className = "", id }: { className?: string; id?: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 text-left text-[0.8125rem] leading-relaxed ${className}`}>
      <input id={id} type="checkbox" name="consent" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-crimson" />
      <span>
        One X Destiny may use these details to reply to me about this, as set out in the{" "}
        <Link href="/privacy/" target="_blank" className="underline underline-offset-2">
          privacy policy
        </Link>
        .
      </span>
    </label>
  );
}

export const CONSENT_MISSING = "Please tick the box so we can reply to you.";
/** For forms that check themselves instead of letting the browser. */
export const hasConsent = (form: HTMLFormElement) => (form.elements.namedItem("consent") as HTMLInputElement | null)?.checked === true;
