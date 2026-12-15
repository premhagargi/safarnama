import { cn } from "@/lib/admin/ui/cn";

/**
 * The one loading mark of the CRM: eight short rays turning once a second,
 * drawn to match the spinner on the guest's Trips page. With reduced motion it
 * pulses instead of spinning.
 */
const RAYS = [
  "M12 3v3",
  "M12 18v3",
  "M21 12h-3",
  "M6 12H3",
  "M18.36 5.64l-2.12 2.12",
  "M7.76 16.24l-2.12 2.12",
  "M18.36 18.36l-2.12-2.12",
  "M7.76 7.76L5.64 5.64",
];

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className={cn("oxd-spin shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      {RAYS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/**
 * A whole area that is loading: the spinner centred in the space the content
 * will take, so nothing jumps when it arrives. Announces itself to screen readers.
 */
export function LoadingArea({ label, className }: { label: string; className?: string }) {
  return (
    <div role="status" className={cn("flex min-h-40 items-center justify-center", className)}>
      <Spinner size={26} className="text-brand-crimson" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
