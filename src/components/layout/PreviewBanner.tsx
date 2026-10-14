import Link from "next/link";
import { PREVIEW_NOTICE } from "@/lib/site";

/** Slim strip on every page while trips are placeholders (src/lib/site.ts). */
export function PreviewBanner() {
  if (!PREVIEW_NOTICE) return null;
  return (
    <div className="border-b border-night-line bg-night-800 text-ivory-muted">
      <div className="wrap flex min-h-9 items-center justify-center gap-3 py-1.5 text-center">
        <span className="t-meta text-champagne">Preview</span>
        <span className="text-[0.75rem] leading-snug">
          Trips, dates, prices and seats on this site are placeholders. Booking and sign-up open at launch.{" "}
          <Link href="/about/#this-preview" className="underline underline-offset-2 hover:text-ivory">
            What this means
          </Link>
        </span>
      </div>
    </div>
  );
}
