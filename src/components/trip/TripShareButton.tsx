"use client";

import { Icon } from "@/components/ui/Icon";
import { useOrigin } from "@/components/origin/OriginContext";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { Destination, Trip } from "@/data/types";
import { dateRange, rupees, two, year } from "@/lib/format";
import { absoluteUrl } from "@/lib/site";
import { toast } from "sonner";

/**
 * Package Share button for Tour & Vacation detail pages.
 * Shares strictly as a URL link (`navigator.share({ title, text, url })`) without
 * image file attachments so WhatsApp, iMessage, and Telegram render the rich
 * clickable OpenGraph link preview card (photo + title + summary + domain).
 */
export function TripShareButton({
  trip,
  destination,
  variant = "circle",
}: {
  trip: Trip;
  destination: Destination;
  variant?: "circle" | "pill" | "block";
}) {
  const { origin } = useOrigin();

  const handleShare = async () => {
    const liveUrl =
      typeof window !== "undefined" ? window.location.href : absoluteUrl(tripPath(trip));
    const own = isOwnWay(trip);
    const activeOrigin = own ? undefined : origin;
    const price = priceFrom(trip, activeOrigin);
    const next = nextDeparture(trip, activeOrigin);

    const place =
      trip.name.toLowerCase().includes(destination.city.toLowerCase())
        ? destination.region
        : `${destination.city}, ${destination.region}`;
    const duration = `${two(trip.days)}D / ${two(trip.nights)}N`;
    const pricePart = price ? `From ${rupees(price)}` : null;
    const datePart = next
      ? `Next: ${dateRange(next.departure.start, next.departure.end)} ${year(next.departure.start)}`
      : null;

    const shortSummary = [
      `${trip.name} · ${place} (${duration})`,
      [pricePart, datePart].filter(Boolean).join(" · "),
    ]
      .filter(Boolean)
      .join(" · ");

    const shareTitle = `${trip.name} · ONE-X-DESTINY`;
    const whatsappText = `${shortSummary}\n${liveUrl}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareTitle,
          text: shortSummary,
          url: liveUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }

    const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(whatsappText);
        toast.success("Package share link copied", {
          description: "Ready to paste with rich link preview.",
          action: {
            label: "WhatsApp",
            onClick: () => window.open(whatsappHref, "_blank", "noopener,noreferrer"),
          },
        });
        return;
      } catch {
        // Fall back directly to WhatsApp link share
      }
    }

    window.open(whatsappHref, "_blank", "noopener,noreferrer");
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={`Share ${trip.name}`}
      className={
        variant === "circle"
          ? "grid h-10 w-10 place-items-center rounded-full bg-paper-0 text-ink shadow-md transition-transform active:scale-95 cursor-pointer"
          : variant === "block"
          ? "flex h-11 w-full items-center justify-center gap-2 rounded-full border border-paper-line bg-paper-0 t-body-sm font-semibold text-ink hover:bg-paper-100 transition-colors cursor-pointer"
          : "inline-flex h-9 items-center gap-2 rounded-full border border-paper-line bg-paper-0 px-3 t-body-sm font-semibold text-ink hover:bg-paper-100 transition-colors cursor-pointer"
      }
    >
      <Icon name="share" size={variant === "circle" ? 18 : 15} />
      {variant !== "circle" ? <span>Share</span> : null}
    </button>
  );
}
