"use client";

/**
 * PlannerMap — Mapbox GL JS map rendered inside the PlannerPane.
 *
 * • Defaults to an India overview (centre 22.5°N 82°E, zoom 4.2)
 * • Flies smoothly to the active destination as the chat proceeds
 * • Drops a custom pin for every card returned by the AI
 * • Clean — no overlapping badges, pills or UI chrome on the map itself
 * • The "Open in Mapbox" / external link is removed; the map is purely visual
 *
 * Token: NEXT_PUBLIC_MAPBOX_TOKEN (set in .env.local)
 *
 * ─── Google Maps fallback (kept for easy revert) ──────────────────────────
 * If you need to switch back to the Google Maps iframe, comment out the
 * Mapbox block below and uncomment the /* GOOGLE MAPS FALLBACK * / section.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { useEffect, useMemo, useRef, useState } from "react";
import MapGL, { Marker, NavigationControl, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import type { PlanCard } from "@/app/api/plan/route";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

/** Default view: India centred, tilted dramatic side angle */
const INDIA_VIEW = { longitude: 82, latitude: 22.5, zoom: 4.2, pitch: 58, bearing: -14 } as const;

/** Mapbox Standard style */
const MAP_STYLE = "mapbox://styles/mapbox/standard";

interface Props {
  cards: PlanCard[];
  /** Lat/lng to fly to (overrides activeSlug lookup) */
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
  const mapRef = useRef<MapRef>(null);
  const lastActiveSlugRef = useRef<string | undefined>(activeSlug);

  useEffect(() => {
    if (activeSlug) {
      lastActiveSlugRef.current = activeSlug;
    }
  }, [activeSlug]);

  const effectiveSlug = activeSlug || lastActiveSlugRef.current;

  const activeCard = useMemo(() => {
    if (effectiveSlug) {
      const found = cards.find((c) => c.slug === effectiveSlug);
      if (found) return found;
    }
    return cards[0] ?? null;
  }, [cards, effectiveSlug]);

  // Derive the target viewport
  const target = useMemo(() => {
    if (center) return { longitude: center[1], latitude: center[0], zoom: zoom ?? 9 };
    if (activeCard) return { longitude: activeCard.lng, latitude: activeCard.lat, zoom: zoom ?? 8.5 };
    return null;
  }, [center, zoom, activeCard]);

  // Fly to target whenever it changes, keeping dramatic 3D side tilt (pitch) and bearing
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !target) return;
    map.flyTo({
      center: [target.longitude, target.latitude],
      zoom: target.zoom,
      pitch: 62,
      bearing: -16,
      duration: 1800,
      essential: true,
    });
  }, [target]);

  const handleMapLoad = () => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    map.setPitch(58);
    map.setBearing(-14);
    try {
      map.setConfigProperty("basemap", "lightPreset", "dusk");
    } catch {
      // style already configured
    }
    try {
      if (!map.getSource("mapbox-dem")) {
        map.addSource("mapbox-dem", {
          type: "raster-dem",
          url: "mapbox://mapbox.mapbox-terrain-dem-v1",
          tileSize: 512,
          maxzoom: 14,
        });
        map.setTerrain({ source: "mapbox-dem", exaggeration: 1.4 });
      }
    } catch {
      // terrain already loaded or style not ready
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapGL
        ref={mapRef}
        mapboxAccessToken={MAPBOX_TOKEN}
        initialViewState={INDIA_VIEW}
        style={{ width: "100%", height: "100%" }}
        mapStyle={MAP_STYLE}
        config={{
          basemap: {
            lightPreset: "dusk",
          },
        }}
        attributionControl={false}
        logoPosition="bottom-left"
        maxPitch={85}
        dragRotate={true}
        pitchWithRotate={true}
        touchPitch={true}
        onLoad={handleMapLoad}
        reuseMaps
      >
        {/* Navigation control — compass + zoom, compact position */}
        <NavigationControl position={compact ? "bottom-right" : "top-right"} showCompass={true} visualizePitch={true} />

        {/* One marker per card */}
        {cards.map((card) => (
          <Marker
            key={card.slug}
            longitude={card.lng}
            latitude={card.lat}
            anchor="bottom"
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              onSelectCard?.(card);
            }}
          >
            <PinMarker
              label={card.title}
              active={card.slug === activeSlug || card.slug === activeCard?.slug}
              compact={compact}
            />
          </Marker>
        ))}
      </MapGL>
    </div>
  );
}

/** Branded map pin — ink dot with city label, glows when active */
function PinMarker({
  label,
  active,
  compact,
}: {
  label: string;
  active: boolean;
  compact: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 cursor-pointer select-none">
      {/* Label above pin — hidden in compact mode */}
      {!compact && (
        <span
          className={`
            max-w-[120px] truncate rounded-full px-2 py-0.5
            text-[0.65rem] font-semibold leading-tight shadow-sm
            transition-all duration-200
            ${active
              ? "bg-[#16140f] text-[#c7a86b] ring-1 ring-[#c7a86b]/40"
              : "bg-white/90 text-[#16140f]/70 backdrop-blur-sm"
            }
          `}
        >
          {label}
        </span>
      )}

      {/* Pin dot */}
      <span className="relative flex items-center justify-center">
        {active && (
          <span className="absolute inline-flex h-5 w-5 animate-ping rounded-full bg-[#c7a86b] opacity-50" />
        )}
        <span
          className={`
            relative inline-flex rounded-full border-2 border-white shadow-md
            transition-all duration-200
            ${active ? "h-4 w-4 bg-[#c7a86b]" : "h-3 w-3 bg-[#16140f]"}
          `}
        />
      </span>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   GOOGLE MAPS FALLBACK — uncomment to revert to the iframe embed
   ═══════════════════════════════════════════════════════════════════════════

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
    if (activeCard) return `${activeCard.title}, ${activeCard.subtitle || "India"}`;
    return "India";
  }, [center, activeCard]);

  const mapZoom = zoom ?? (compact ? 9 : activeCard ? 8 : 5);
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=${mapZoom}&ie=UTF8&iwloc=&output=embed`;

  return (
    <div className="relative h-full w-full bg-paper-50 overflow-hidden">
      <iframe
        title={`Google Map - ${activeCard?.title ?? "India"}`}
        src={embedUrl}
        className="h-full w-full border-0"
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  );
}

   ═══════════════════════════════════════════════════════════════════════════
   END GOOGLE MAPS FALLBACK
   ═══════════════════════════════════════════════════════════════════════════ */
