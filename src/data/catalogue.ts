/**
 * The trip catalogue as plain data, for the phone app (GET /api/catalogue).
 *
 * The website imports src/data directly; an installed app can't, so it reads
 * the same records from here and a changed price or date reaches it without an
 * app release. Everything in it is already public on the trip pages.
 */
import crypto from "crypto";
import { DESTINATIONS } from "./destinations";
import manifest from "./media-manifest.json" with { type: "json" };
import { mediaFor, photosFor } from "./media";
import { ORIGINS } from "./origins";
import { allTrips } from "./queries";
import type { OriginCity, Trip } from "./types";

export interface CataloguePhoto {
  /** Site path or full https address. */
  src: string;
  alt: string;
  /** Widths that exist as `-<width>.webp` beside a site photo; empty when the host resizes by itself. */
  widths: number[];
}

export interface CatalogueTrip extends Omit<Trip, "seo" | "provisional"> {
  photos: CataloguePhoto[];
  /** Dominant colour of the lead photo, shown while it loads. */
  tone: string;
}

export interface Catalogue {
  version: string;
  origins: { slug: OriginCity; name: string }[];
  destinations: { slug: string; city: string; region: string }[];
  trips: CatalogueTrip[];
}

function photos(slug: string, city: string): CataloguePhoto[] {
  const widths = manifest as Record<string, number[]>;
  return photosFor(slug, city).map((p) => ({ ...p, widths: widths[p.src] ?? [] }));
}

function toCatalogueTrip({ seo: _seo, provisional: _provisional, ...trip }: Trip): CatalogueTrip {
  const city = DESTINATIONS.find((d) => d.slug === trip.destination)?.city ?? trip.name;
  return { ...trip, photos: photos(trip.destination, city), tone: mediaFor(trip.destination).tone };
}

/** Trips to the same place share its photos, so each starts on a different one: two rows never look like one trip. */
function ownCovers(trips: CatalogueTrip[]): CatalogueTrip[] {
  const taken = new Set<string>();
  return trips.map((trip) => {
    // Files on our own site first, since a cover has to be there when the page opens.
    const free = trip.photos.filter((p) => !taken.has(p.src));
    const cover = free.find((p) => p.widths.length > 0) ?? free[0] ?? trip.photos[0];
    if (!cover) return trip;
    taken.add(cover.src);
    return { ...trip, photos: [cover, ...trip.photos.filter((p) => p !== cover)] };
  });
}

function build(): Catalogue {
  const body = {
    origins: ORIGINS.map(({ slug, name }) => ({ slug, name })),
    destinations: DESTINATIONS.map(({ slug, city, region }) => ({ slug, city, region })),
    trips: ownCovers(allTrips().map(toCatalogueTrip)),
  };
  const version = crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 16);
  return { version, ...body };
}

let cached: Catalogue | null = null;
/** The data is compiled in, so it can only change with a deploy. */
export const catalogue = (): Catalogue => (cached ??= build());
