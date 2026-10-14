import type { Destination, OriginCity } from "@/data/types";
import { originName } from "@/data/origins";

/**
 * Route sketch: real coordinates, simple equirectangular projection.
 * Shows which cities a trip leaves from and where it goes. Drawn in SVG so
 * it needs no tile server; MapLibre replaces it when the day-by-day map
 * with stops is built (plan §3, section 7).
 */
const CITY_LL: Record<OriginCity, [number, number]> = {
  bengaluru: [12.9716, 77.5946],
  mysuru: [12.2958, 76.6394],
  hubballi: [15.3647, 75.124],
  belagavi: [15.8497, 74.4977],
  mangaluru: [12.9141, 74.856],
};

function parseCoords(s: string): [number, number] {
  const m = s.match(/([\d.]+)° N ([\d.]+)° E/);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

export function RouteMap({ destination, origins, ownWay }: { destination: Destination; origins: OriginCity[]; ownWay: boolean }) {
  const dest = parseCoords(destination.coordinates);
  const pts = [...origins.map((o) => CITY_LL[o]), dest];
  const lats = pts.map((p) => p[0]);
  const lons = pts.map((p) => p[1]);
  const pad = 0.9;
  const minLat = Math.min(...lats) - pad;
  const maxLat = Math.max(...lats) + pad;
  const minLon = Math.min(...lons) - pad * 1.4;
  const maxLon = Math.max(...lons) + pad * 1.4;
  const W = 600;
  const H = Math.max(240, Math.min(380, (W * (maxLat - minLat)) / (maxLon - minLon)));
  const x = (lon: number) => ((lon - minLon) / (maxLon - minLon)) * W;
  const y = (lat: number) => H - ((lat - minLat) / (maxLat - minLat)) * H;
  const [dy, dx] = [y(dest[0]), x(dest[1])];

  return (
    <figure className="border border-paper-line bg-night-900 text-ivory">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Route sketch: ${origins.map(originName).join(", ")} to ${destination.city}`}>
        <defs>
          <pattern id={`grid-${destination.slug}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="#E8E0D2" strokeWidth=".5" opacity=".08" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill={`url(#grid-${destination.slug})`} />
        {!ownWay
          ? origins.map((o) => {
              const [la, lo] = CITY_LL[o];
              const ox = x(lo);
              const oy = y(la);
              const mx = (ox + dx) / 2 + (dy - oy) * 0.18;
              const my = (oy + dy) / 2 - (dx - ox) * 0.18;
              return (
                <g key={o}>
                  <path d={`M${ox} ${oy} Q${mx} ${my} ${dx} ${dy}`} fill="none" stroke="#C7A86B" strokeWidth="1.4" strokeDasharray="2 6" strokeLinecap="round" />
                  <circle cx={ox} cy={oy} r="4.5" fill="#0B0A08" stroke="#C7A86B" strokeWidth="1.3" />
                  <text x={ox + 9} y={oy + 4} fill="#A39C8F" fontSize="12" fontFamily="var(--font-mono)" letterSpacing=".08em">
                    {originName(o).toUpperCase()}
                  </text>
                </g>
              );
            })
          : null}
        <circle cx={dx} cy={dy} r="16" fill="none" stroke="#C7A86B" strokeWidth=".8" opacity=".5" />
        <circle cx={dx} cy={dy} r="6" fill="#C7A86B" />
        <text x={dx + 22} y={dy + 4} fill="#E8E0D2" fontSize="14" fontFamily="var(--font-display)" fontWeight="600">
          {destination.city}
        </text>
      </svg>
      <figcaption className="t-meta flex justify-between gap-3 border-t border-night-line px-4 py-3 text-ivory-muted">
        <span>{ownWay ? "Make your own way" : "Route sketch"}</span>
        <span>{destination.coordinates}</span>
      </figcaption>
    </figure>
  );
}
