import Link from "next/link";

/** Wordmark: simple text in Argent display serif. */
export function Logo({ tone = "night", asLink = true }: { tone?: "night" | "paper"; asLink?: boolean }) {
  const mark = (
    <span
      className={`font-[family-name:var(--font-display)] text-[1.35rem] sm:text-[1.55rem] font-extralight tracking-[0.05em] leading-none uppercase ${
        tone === "night" ? "text-ivory" : "text-ink"
      }`}
      aria-label="ONEX DESTINY"
    >
      ONEX DESTINY
    </span>
  );
  if (!asLink) return mark;
  return (
    <Link href="/" className="inline-flex min-h-11 items-center" aria-label="ONEX DESTINY — home">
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
