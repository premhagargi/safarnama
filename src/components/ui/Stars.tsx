const PATH = "M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.45 6.19 20.5l1.11-6.47L2.6 9.45l6.5-.95Z";

/** Five stars filled to `rating`, to the nearest tenth. Colour comes from the text colour. */
export function Stars({ rating, size = 16, className = "" }: { rating: number; size?: number; className?: string }) {
  const row = (filled: boolean) =>
    [0, 1, 2, 3, 4].map((i) => (
      <svg key={i} width={size} height={size} viewBox="0 0 24 24" className="shrink-0" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
        <path d={PATH} />
      </svg>
    ));
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className={`relative inline-flex ${className}`} style={{ width: size * 5 }}>
      <span aria-hidden className="flex opacity-40">{row(false)}</span>
      <span aria-hidden className="absolute inset-y-0 left-0 flex overflow-hidden" style={{ width: `${(Math.min(5, Math.max(0, rating)) / 5) * 100}%` }}>
        {row(true)}
      </span>
    </span>
  );
}
