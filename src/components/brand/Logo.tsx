import Link from "next/link";

/** Wordmark: ONEX in display serif, DESTINY in mono, joined by a Meridian tick. */
export function Logo({ tone = "night", asLink = true }: { tone?: "night" | "paper"; asLink?: boolean }) {
  const mark = (
    <span className="inline-flex items-center gap-2.5 leading-none" aria-label="ONE-X-DESTINY">
      <span
        aria-hidden
        className={`font-[family-name:var(--font-display)] text-[1.55rem] font-semibold tracking-[0.06em] ${
          tone === "night" ? "text-ivory" : "text-ink"
        }`}
      >
        ONE-X
      </span>
      <span aria-hidden className={`h-px w-5 ${tone === "night" ? "bg-champagne" : "bg-brass"}`} />
      <span aria-hidden className={`t-meta !text-[0.625rem] !tracking-[0.28em] ${tone === "night" ? "text-ivory-muted" : "text-ink-muted"}`}>
        DESTINY
      </span>
    </span>
  );
  if (!asLink) return mark;
  return (
    <Link href="/" className="inline-flex min-h-11 items-center" aria-label="ONE-X-DESTINY — home">
      {mark}
    </Link>
  );
}

/** OX monogram inside a square frame — used as the favicon source and on the card. */
export function Monogram({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect x="1" y="1" width="30" height="30" fill="none" stroke="#C7A86B" strokeWidth="1" />
      <text x="16" y="21" textAnchor="middle" fontFamily="Georgia, serif" fontSize="13" fill="#E8E0D2" letterSpacing="0.5">
        OX
      </text>
    </svg>
  );
}
