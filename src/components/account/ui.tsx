"use client";

import { Spot } from "@/components/art/Spot";
import type { SpotName } from "@/components/art/spots";
import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { Spinner } from "@/components/ui/Spinner";
import { guestMessage } from "@/lib/client-api";

export const fieldClass =
  "h-12 w-full rounded-2xl border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none transition-colors placeholder:text-ink-muted/60 focus:border-ink";

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function copy(text: string, label: string) {
  const failed = () => toast.error(`Couldn't copy the ${label.toLowerCase()}`, { description: `Select ${text} and copy it yourself.` });
  if (!navigator.clipboard?.writeText) return failed();
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success(`${label} copied`, { description: text }))
    .catch(failed);
}

export function PageTitle({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
      <div className="min-w-0">
        <h1 className="font-[family-name:var(--font-display)] text-[2rem] font-medium leading-tight text-ink">{title}</h1>
        {intro ? <p className="mt-1 max-w-md text-sm text-ink-muted">{intro}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 font-[family-name:var(--font-sans)] text-lg font-semibold text-ink">{children}</h2>;
}

export function RowList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-paper-line">{children}</ul>;
}

/** A tappable full-width row: icon, label, optional value, chevron. */
export function LinkRow({ href, icon, label, value }: { href: string; icon: HouseIconName; label: string; value?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-4 py-3 text-ink active:bg-paper-100">
        <HouseIcon name={icon} size={22} className="shrink-0" />
        <span className="min-w-0 flex-1 text-base">{label}</span>
        {value ? <span className="text-sm text-ink-muted">{value}</span> : null}
        <HouseIcon name="chevronRight" size={18} className="shrink-0 text-ink-muted" />
      </Link>
    </li>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "warn" | "off"; children: ReactNode }) {
  const tones = {
    ok: "bg-ok-paper/10 text-ok-paper",
    warn: "bg-warn-paper/10 text-warn-paper",
    off: "bg-paper-100 text-ink-muted",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex justify-center py-20">
      <Spinner size={26} className="text-crimson" />
    </div>
  );
}

/** A load that failed: what happened, in plain words, and a retry that shows it's working. */
export function LoadError({ onRetry, error, retrying = false, what = "this" }: { onRetry: () => void; error?: unknown; retrying?: boolean; what?: string }) {
  const reason = guestMessage(error, "Check your connection and try again.");
  return (
    <div role="alert" className="rounded-3xl border border-paper-line bg-paper-0 p-6">
      <p className="text-base font-semibold text-ink">We couldn&rsquo;t load {what}</p>
      <p className="mt-1 text-sm text-ink-soft">{reason}</p>
      <button type="button" onClick={onRetry} disabled={retrying} aria-busy={retrying} className="btn btn-ghost-paper mt-4 min-w-32">
        {retrying ? <Spinner size={14} /> : null}
        {retrying ? "Trying again" : "Try again"}
      </button>
    </div>
  );
}

export function EmptyState({ icon, art, title, text, children }: { icon: HouseIconName; art?: SpotName; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-paper-line bg-paper-0 px-6 py-12 text-center">
      {art ? <Spot name={art} className="max-w-[180px]" /> : <HouseIcon name={icon} size={32} className="text-crimson" />}
      <h2 className="mt-4 font-[family-name:var(--font-sans)] text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div> : null}
    </div>
  );
}
