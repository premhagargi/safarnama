/**
 * The tick from the icon set, drawn on with a pen stroke when `drawn` turns
 * true. Uses pathLength so the dash maths stays the same at every size.
 */
export function AnimatedCheck({ size = 16, drawn, className }: { size?: number; drawn: boolean; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={size <= 14 ? 2.4 : 2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 12.5 9.5 17 19 7.5" pathLength={1} className="oxd-check-path" data-drawn={drawn || undefined} />
    </svg>
  );
}
