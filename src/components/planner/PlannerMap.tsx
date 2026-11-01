"use client";

/**
 * Google Maps embed rendered inside the PlannerPane.
 * Embedded via responsive Google Maps iframe — no external API key or Leaflet dependency.
 */
import { useMemo, useState } from "react";
import type { PlanCard } from "@/app/api/plan/route";

interface Props {
  cards: PlanCard[];
  center?: [number, number];
  zoom?: number;
  compact?: boolean;
  activeSlug?: string;
  onSelectCard?: (card: PlanCard) => void;
}

export default function PlannerMap({
  cards,
  center,
  zoom,
  compact = false,
  activeSlug,
  onSelectCard,
}: Props) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const activeCard = useMemo(() => {
    if (activeSlug) {
      const found = cards.find((c) => c.slug === activeSlug);
      if (found) return found;
    }
    return cards[selectedIdx] ?? cards[0];
  }, [cards, activeSlug, selectedIdx]);

  const query = useMemo(() => {
    if (center) return `${center[0]},${center[1]}`;
    if (activeCard) {
      return `${activeCard.title}, ${activeCard.subtitle || "India"}`;
    }
    return "India";
  }, [center, activeCard]);

  const mapZoom = zoom ?? (compact ? 9 : activeCard ? 8 : 5);
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=${mapZoom}&ie=UTF8&iwloc=&output=embed`;
  const externalMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

  return (
    <div className="relative h-full w-full bg-paper-50 overflow-hidden">
      {/* Google Maps iframe */}
      <iframe
        title={`Google Map - ${activeCard?.title ?? "India"}`}
        src={embedUrl}
        className="h-full w-full border-0"
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
      />

      {/* Overview badge when no destination card is active yet */}
      {!compact && !activeCard && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 shadow-sm backdrop-blur-sm border border-paper-line">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brass opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-brass"></span>
          </span>
          <span className="text-[0.72rem] font-medium text-ink/75">
            India Overview · Targets appear as you chat
          </span>
        </div>
      )}

      {/* Floating pin switcher if multiple cards are available and not compact */}
      {!compact && cards.length > 1 && (
        <div className="absolute top-3 left-3 right-3 z-10 flex items-center gap-1.5 overflow-x-auto rounded-lg bg-white/95 p-1.5 shadow-md backdrop-blur-sm scrollbar-none">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-ink/40 pl-2 pr-1 flex-none">
            Map pin:
          </span>
          {cards.map((card, idx) => {
            const isSelected = activeCard?.slug === card.slug;
            return (
              <button
                key={card.slug}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  onSelectCard?.(card);
                }}
                className={`flex-none rounded-md px-2.5 py-1 text-[0.75rem] font-medium transition-colors ${
                  isSelected
                    ? "bg-ink text-ivory shadow-xs"
                    : "text-ink/75 hover:bg-paper-100 hover:text-ink"
                }`}
              >
                {card.title}
              </button>
            );
          })}
        </div>
      )}

      {/* "Open in Google Maps" external link badge */}
      <a
        href={externalMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Open in Google Maps"
        className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[0.72rem] font-medium text-ink shadow-sm backdrop-blur-sm transition-all hover:bg-white hover:shadow-md"
      >
        <span>Open in Google Maps</span>
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      </a>
    </div>
  );
}
