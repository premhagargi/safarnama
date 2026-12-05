"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { useOrigin } from "@/components/origin/OriginContext";
import { isOwnWay, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import type { Destination, Trip } from "@/data/types";
import { dateRange, rupees, two, year } from "@/lib/format";
import { absoluteUrl } from "@/lib/site";
import { toast } from "sonner";

/**
 * Package Share button for Tour & Vacation detail pages.
 * - Pre-caches the package hero photo into a File so Web Share Level 2 attaches
 *   the image synchronously within the click gesture (required on iOS Safari).
 * - Formats a clean structured summary (name, destination, duration, price, next dates, URL).
 * - Falls back cleanly to native URL share (using og:image) or clipboard + WhatsApp on desktop.
 */
export function TripShareButton({
  trip,
  destination,
  photoUrl,
  variant = "circle",
}: {
  trip: Trip;
  destination: Destination;
  photoUrl: string | null;
  variant?: "circle" | "pill";
}) {
  const { origin } = useOrigin();
  const cachedFileRef = useRef<File | null>(null);

  useEffect(() => {
    cachedFileRef.current = null;
    if (!photoUrl || typeof navigator === "undefined" || typeof navigator.canShare !== "function") {
      return;
    }

    let cancelled = false;
    const ctrl = new AbortController();

    fetch(photoUrl, { mode: "cors", signal: ctrl.signal })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (cancelled || !blob) return;
        const mime = blob.type.startsWith("image/") ? blob.type : "image/jpeg";
        const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
        const file = new File([blob], `${trip.slug}.${ext}`, { type: mime });
        if (navigator.canShare({ files: [file] })) {
          cachedFileRef.current = file;
        }
      })
      .catch(() => {
        /* Share falls back seamlessly to link + og:image preview */
      });

    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [photoUrl, trip.slug]);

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
      ? `Next departure: ${dateRange(next.departure.start, next.departure.end)} ${year(next.departure.start)}`
      : null;
    const detailsLine = [pricePart, datePart].filter(Boolean).join(" · ");

    const messageHeader = [
      `*${trip.name}* · ${place} (${duration})`,
      trip.subline,
      detailsLine,
    ]
      .filter(Boolean)
      .join("\n");

    const fullFormattedText = `${messageHeader}\n\nExplore itinerary & dates:\n${liveUrl}`;
    const shareTitle = `${trip.name} · ONE-X-DESTINY`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      const file = cachedFileRef.current;
      if (file) {
        try {
          await navigator.share({
            title: shareTitle,
            text: fullFormattedText,
            files: [file],
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          // Fall through to URL share (relies on og:image preview)
        }
      }

      try {
        await navigator.share({
          title: shareTitle,
          text: `${messageHeader}\n\nExplore itinerary & dates:`,
          url: liveUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }

    const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(fullFormattedText)}`;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(fullFormattedText);
        toast.success("Package details copied", {
          description: "Ready to paste or share with preview.",
          action: {
            label: "WhatsApp",
            onClick: () => window.open(whatsappHref, "_blank", "noopener,noreferrer"),
          },
        });
        return;
      } catch {
        // Fall back to WhatsApp share intent directly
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
          ? "grid h-10 w-10 place-items-center rounded-full bg-paper-0/95 text-ink shadow-md backdrop-blur-xs transition-transform active:scale-95 cursor-pointer"
          : "inline-flex h-9 items-center gap-2 rounded-lg border border-paper-line bg-paper-0 px-3 t-body-sm font-semibold text-ink hover:bg-paper-100 transition-colors cursor-pointer"
      }
    >
      <Icon name="share" size={variant === "circle" ? 18 : 15} />
      {variant === "pill" ? <span>Share</span> : null}
    </button>
  );
}
