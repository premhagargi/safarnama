/**
 * The passports page is a task, not a place to browse: just the brand, a way back
 * to the trip, and a quiet note that the page is private. No menu, no footer.
 */
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export function DocumentsBar({
  bookingNumber,
}: {
  bookingNumber: string | null;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-paper-line bg-paper-0/90 backdrop-blur-sm">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Logo tone="paper" size="sm" />
        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-1.5 text-sm text-ink-muted sm:flex">
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <rect
                x="4.25"
                y="8.75"
                width="11.5"
                height="8"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M6.75 8.75V6.5a3.25 3.25 0 0 1 6.5 0v2.25"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            Private to your account
          </span>
          <Link
            href={
              bookingNumber
                ? `/account/trips/${encodeURIComponent(bookingNumber)}/`
                : "/account/trips/"
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-paper-line px-4 text-sm font-medium text-ink hover:bg-paper-50"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <path
                d="M11.75 5.5 7.25 10l4.5 4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {bookingNumber ? "Back to your trip" : "Your trips"}
          </Link>
        </div>
      </div>
    </header>
  );
}
