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
import { framing, mediaFor, photosFor } from "./media";
import { ORIGINS } from "./origins";
import { allTrips } from "./queries";
import type { Catalogue, CataloguePhoto, CatalogueTrip } from "./catalogue-types";
import type { Trip } from "./types";

function frameOf(src: string): CataloguePhoto["frame"] {
  const f = framing(src);
  const [x = 50, y = 50] = (f["--at-phone"] ?? "").split(" ").map(parseFloat);
  return { x, y, rise: parseFloat(f["--rise"] ?? "0") };
}

function photos(slug: string, city: string): CataloguePhoto[] {
  const widths = manifest as Record<string, number[]>;
  return photosFor(slug, city).map((p) => ({ ...p, widths: widths[p.src] ?? [], frame: frameOf(p.src) }));
}

function toCatalogueTrip({ seo: _seo, provisional: _provisional, ...trip }: Trip): CatalogueTrip {
  const city = DESTINATIONS.find((d) => d.slug === trip.destination)?.city ?? trip.name;
  return { ...trip, photos: photos(trip.destination, city), tone: mediaFor(trip.destination).tone };
}

/** Trips to the same place share its photos, so each starts on a different one: two rows never look like one trip. */
function ownCovers(trips: CatalogueTrip[]): CatalogueTrip[] {
  const taken = new Set<string>();
  return trips.map((trip) => {
    const cover = trip.photos.find((p) => !taken.has(p.src)) ?? trip.photos[0];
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
