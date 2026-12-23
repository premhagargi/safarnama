"use client";

import { Spot } from "@/components/art/Spot";
import type { SpotName } from "@/components/art/spots";
import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { Spinner } from "@/components/ui/Spinner";

export const fieldClass =
  "h-13 w-full rounded-2xl border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none transition-colors placeholder:text-ink-muted/60 focus:border-ink";

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function copy(text: string, label: string) {
  navigator.clipboard
    ?.writeText(text)
    .then(() => toast.success(`${label} copied`))
    .catch(() => toast.error("Could not copy"));
}

export function PageTitle({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.875rem,8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.032em] text-ink text-balance">{title}</h1>
        {intro ? <p className="mt-2 max-w-md text-base text-ink-soft">{intro}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="h-block text-ink">{children}</h2>;
}

export function RowList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-paper-line">{children}</ul>;
}

/** A tappable full-width row: icon, label, optional value, chevron. */
export function LinkRow({ href, icon, label, value }: { href: string; icon: HouseIconName; label: string; value?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="group flex min-h-15 items-center gap-4 py-3 text-ink">
        <HouseIcon name={icon} size={22} className="shrink-0" />
        <span className="min-w-0 flex-1 text-base underline-offset-4 group-hover:underline">{label}</span>
        {value ? <span className="text-base text-ink-muted tnum">{value}</span> : null}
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

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="max-w-md py-6">
      <p className="text-base text-ink">We couldn&rsquo;t load this. Check your connection and try again.</p>
      <button type="button" onClick={onRetry} className="btn btn-ghost-paper mt-4">
        Try again
      </button>
    </div>
  );
}

export function EmptyState({ icon, art, title, text, children }: { icon: HouseIconName; art?: SpotName; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex max-w-2xl flex-col items-center px-2 py-6 text-center sm:items-start sm:text-left">
      {art ? <Spot name={art} className="max-w-[200px]" /> : <HouseIcon name={icon} size={32} className="text-crimson" />}
      <h2 className="h-block mt-5 !mb-0 text-ink">{title}</h2>
      <p className="mt-2 max-w-sm text-base text-ink-soft">{text}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">{children}</div> : null}
    </div>
  );
}
