import { cn } from "@/lib/admin/ui/cn";

/**
 * A quarter arc over a faint track. The arc turns at a steady speed; with
 * reduced motion it pulses instead of spinning.
 */
export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  const stroke = size <= 14 ? 2.4 : 2.1;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      className={cn("oxd-spin", className)}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="8.5" opacity="0.2" />
      <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" />
    </svg>
  );
}
