"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import MapGL, { Marker, NavigationControl, Source, Layer, type MapRef } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import type { Destination, OriginCity } from "@/data/types";
import { originName } from "@/data/origins";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
const MAP_STYLE = "mapbox://styles/mapbox/standard";

const CITY_COORDS: Record<OriginCity, { name: string; lng: number; lat: number }> = {
  delhi: { name: "Delhi", lng: 77.209, lat: 28.6139 },
  mumbai: { name: "Mumbai", lng: 72.8777, lat: 19.076 },
  bengaluru: { name: "Bengaluru", lng: 77.5946, lat: 12.9716 },
  hyderabad: { name: "Hyderabad", lng: 78.4867, lat: 17.385 },
  kolkata: { name: "Kolkata", lng: 88.3639, lat: 22.5726 },
};

function parseCoords(s: string): [number, number] {
  const m = s.match(/([\d.]+)° N ([\d.]+)° E/);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

/** Generates smooth curved arc coordinates between two geographic points */
function createCurvedArc(start: [number, number], end: [number, number], curvature = 0.16): [number, number][] {
  const [lng1, lat1] = start;
  const [lng2, lat2] = end;

  // Midpoint with perpendicular displacement to give a natural flight arc
  const midLng = (lng1 + lng2) / 2 + (lat1 - lat2) * curvature;
  const midLat = (lat1 + lat2) / 2 + (lng2 - lng1) * curvature;

  const points: [number, number][] = [];
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const invT = 1 - t;
    const lng = invT * invT * lng1 + 2 * invT * t * midLng + t * t * lng2;
    const lat = invT * invT * lat1 + 2 * invT * t * midLat + t * t * lat2;
    points.push([lng, lat]);
  }
  return points;
}

export function RouteMap({
  destination,
  origins,
  ownWay,
}: {
  destination: Destination;
  origins: OriginCity[];
  ownWay: boolean;
}) {
  const mapRef = useRef<MapRef>(null);
  const [mounted, setMounted] = useState(false);
  const [viewMode, setViewMode] = useState<"3d" | "route">("3d");

  useEffect(() => {
    setMounted(true);
  }, []);

  const [destLat, destLng] = useMemo(() => parseCoords(destination.coordinates), [destination.coordinates]);

  // Compute bounding box and initial center covering origins and destination
  const { initialCenter, bounds } = useMemo(() => {
    const points: [number, number][] = [
      [destLng, destLat],
      ...origins.map((o) => [CITY_COORDS[o].lng, CITY_COORDS[o].lat] as [number, number]),
    ];

    const lngs = points.map((p) => p[0]);
    const lats = points.map((p) => p[1]);

    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);

    return {
      initialCenter: {
        longitude: (minLng + maxLng) / 2,
        latitude: (minLat + maxLat) / 2,
      },
      bounds: [
        [minLng, minLat],
        [maxLng, maxLat],
      ] as [[number, number], [number, number]],
    };
  }, [destLng, destLat, origins]);

  // View switchers
  const switchTo3D = () => {
    setViewMode("3d");
    const map = mapRef.current?.getMap();
    if (!map) return;
    map.flyTo({
      center: [destLng, destLat],
      zoom: 8.6,
      pitch: 68,
      bearing: -20,
      duration: 1800,
      essential: true,
    });
  };

  const switchToRoute = () => {
    setViewMode("route");
    const map = mapRef.current?.getMap();
    if (!map) return;
    const camera = map.cameraForBounds(bounds, {
      padding: { top: 80, bottom: 60, left: 60, right: 60 },
      pitch: 56,
      bearing: -14,
      maxZoom: 7,
    });
    if (camera) {
      map.easeTo({
        ...camera,
        pitch: 56,
        bearing: -14,
        duration: 1600,
        essential: true,
      });
    }
  };

  // Frame camera in 3D on initial load with dramatic side tilt and terrain
  const handleMapLoad = () => {
    const map = mapRef.current?.getMap();
    if (!map) return;

    map.setPitch(68);
    map.setBearing(-20);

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
        map.setTerrain({ source: "mapbox-dem", exaggeration: 1.8 });
      }
    } catch {
      // terrain already loaded or style not ready
    }
  };

  // GeoJSON features for the flight/transit routes
  const routeGeoJson = useMemo(() => {
    if (ownWay || origins.length === 0) return null;

    return {
      type: "FeatureCollection" as const,
      features: origins.map((o) => {
        const originCoord = CITY_COORDS[o];
        const arc = createCurvedArc([originCoord.lng, originCoord.lat], [destLng, destLat]);
        return {
          type: "Feature" as const,
          properties: { origin: o, name: originCoord.name },
          geometry: {
            type: "LineString" as const,
            coordinates: arc,
          },
        };
      }),
    };
  }, [origins, destLng, destLat, ownWay]);

  // Fallback to SVG sketch if token is not configured or in no-JS environments
  if (!MAPBOX_TOKEN || !mounted) {
    return (
      <figure className="relative w-full max-w-full min-w-0 overflow-hidden rounded-3xl border border-paper-line bg-paper-0 text-ink">
        <div className="flex h-[360px] w-full items-center justify-center bg-paper-100 text-ink-muted">
          <div className="grid justify-items-center gap-2">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-crimson border-t-transparent" />
            <span className="font-[family-name:var(--font-mono)] text-[0.75rem] uppercase tracking-wider text-ink-muted">
              Loading Route Map...
            </span>
          </div>
        </div>
        <figcaption className="t-meta flex flex-wrap justify-between gap-2 border-t border-paper-line px-4 py-3 text-ink-muted">
          <span>{ownWay ? "Make your own way" : "Route sketch"}</span>
          <span>{destination.coordinates}</span>
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="relative w-full max-w-full min-w-0 overflow-hidden rounded-3xl border border-paper-line bg-paper-0 text-ink">
      {/* Top Map Instrument Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-line bg-paper-50 px-4 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-crimson animate-pulse" />
          <span className="truncate font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.12em] text-ink-soft">
            {ownWay ? "Local Route" : `Transit · ${origins.map(originName).join(", ")}`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="flex items-center rounded-full border border-paper-line bg-paper-0 p-0.5">
            <button
              type="button"
              onClick={switchTo3D}
              className={`rounded-full px-2.5 py-1 font-[family-name:var(--font-mono)] text-[0.625rem] uppercase tracking-[0.12em] transition-all cursor-pointer ${
                viewMode === "3d"
                  ? "bg-crimson text-ivory font-semibold shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              3D Terrain
            </button>
            {!ownWay && origins.length > 0 && (
              <button
                type="button"
                onClick={switchToRoute}
                className={`rounded-full px-2.5 py-1 font-[family-name:var(--font-mono)] text-[0.625rem] uppercase tracking-[0.12em] transition-all cursor-pointer ${
                  viewMode === "route"
                    ? "bg-crimson text-ivory font-semibold shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Full Route
              </button>
            )}
          </div>
          <span className="hidden font-[family-name:var(--font-mono)] text-[0.6875rem] tracking-[0.08em] text-crimson sm:inline">
            Destination {destination.number}
          </span>
        </div>
      </div>

      {/* Mapbox Canvas */}
      <div className="relative h-[380px] w-full sm:h-[420px]">
        <MapGL
          ref={mapRef}
          mapboxAccessToken={MAPBOX_TOKEN}
          mapStyle={MAP_STYLE}
          config={{
            basemap: {
              lightPreset: "dusk",
            },
          }}
          initialViewState={{
            longitude: destLng,
            latitude: destLat,
            zoom: 8.6,
            pitch: 68,
            bearing: -20,
          }}
          maxPitch={85}
          dragRotate={true}
          pitchWithRotate={true}
          touchPitch={true}
          onLoad={handleMapLoad}
          cooperativeGestures={true}
          attributionControl={false}
          style={{ width: "100%", height: "100%" }}
        >
          {/* Subtle Navigation Controls */}
          <NavigationControl position="bottom-right" showCompass={true} visualizePitch={true} />

          {/* Curved Route Lines */}
          {routeGeoJson && (
            <Source id="itinerary-routes" type="geojson" data={routeGeoJson}>
              {/* Outer soft glow line */}
              <Layer
                id="routes-glow"
                type="line"
                slot="middle"
                paint={{
                  "line-color": "#c7a86b",
                  "line-width": 6,
                  "line-opacity": 0.22,
                  "line-blur": 3,
                }}
              />
              {/* Main sharp dashed transit line */}
              <Layer
                id="routes-line"
                type="line"
                slot="middle"
                paint={{
                  "line-color": "#c7a86b",
                  "line-width": 2,
                  "line-dasharray": [3, 2],
                  "line-opacity": 0.85,
                }}
              />
            </Source>
          )}

          {/* Origin Markers */}
          {!ownWay &&
            origins.map((o) => {
              const coord = CITY_COORDS[o];
              return (
                <Marker key={o} longitude={coord.lng} latitude={coord.lat} anchor="center">
                  <div className="group relative flex flex-col items-center">
                    <div className="relative flex h-5 w-5 items-center justify-center rounded-full border border-champagne/80 bg-night-900 shadow-md transition-transform group-hover:scale-125">
                      <span className="h-2 w-2 rounded-full bg-champagne" />
                    </div>
                    <span className="mt-1 rounded border border-night-line bg-night-900/90 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] font-medium uppercase tracking-[0.08em] text-ivory/80 shadow-xs backdrop-blur-xs">
                      {coord.name}
                    </span>
                  </div>
                </Marker>
              );
            })}

          {/* Destination Marker with Pulsing Golden Ring */}
          <Marker longitude={destLng} latitude={destLat} anchor="bottom">
            <div className="relative flex flex-col items-center">
              {/* Pulsing beacon radar ring */}
              <span className="absolute -top-1 h-8 w-8 -translate-y-1/2 animate-ping rounded-full bg-champagne/30" />

              {/* Destination Pin */}
              <div className="relative flex items-center gap-1.5 rounded-full border border-champagne bg-night-900 px-3 py-1 shadow-lg backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-champagne" />
                <span className="font-[family-name:var(--font-display)] text-[0.875rem] font-light leading-none text-ivory">
                  {destination.city}
                </span>
                <span className="ml-0.5 font-[family-name:var(--font-mono)] text-[0.625rem] text-champagne">
                  {destination.number}
                </span>
              </div>

              {/* Pin tail pointer */}
              <div className="h-2 w-2 -translate-y-1 rotate-45 border-r border-b border-champagne bg-night-900" />
            </div>
          </Marker>
        </MapGL>
      </div>

      {/* Map Instrument Footer */}
      <figcaption className="t-meta flex flex-wrap justify-between gap-2 border-t border-paper-line bg-paper-50 px-4 py-3 text-ink-muted">
        <span>{ownWay ? "Make your own way" : "Interactive itinerary route"}</span>
        <span className="font-[family-name:var(--font-mono)]">{destination.coordinates}</span>
      </figcaption>
    </figure>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * SVG ROUTE SKETCH FALLBACK (PRESERVED)
 * ─────────────────────────────────────────────────────────────────────────────
 * export function SvgRouteMapFallback({ destination, origins, ownWay }) {
 *   const dest = parseCoords(destination.coordinates);
 *   const pts = [...origins.map((o) => CITY_COORDS[o]), dest];
 *   const lats = pts.map((p) => p[0]);
 *   const lons = pts.map((p) => p[1]);
 *   const pad = 2.2;
 *   const minLat = Math.min(...lats) - pad;
 *   const maxLat = Math.max(...lats) + pad;
 *   const minLon = Math.min(...lons) - pad * 1.4;
 *   const maxLon = Math.max(...lons) + pad * 1.4;
 *   const W = 600;
 *   const H = Math.max(240, Math.min(380, (W * (maxLat - minLat)) / (maxLon - minLon)));
 *   ...
 * }
 * ───────────────────────────────────────────────────────────────────────────── */