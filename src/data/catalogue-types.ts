/** The shape of GET /api/catalogue. On its own so the phone app can share it without the server code beside it. */
import type { OriginCity, Trip } from "./types";

export interface CataloguePhoto {
  /** Site path or full https address. */
  src: string;
  alt: string;
  /** Widths that exist as `-<width>.webp` beside a site photo; empty when the host resizes by itself. */
  widths: number[];
  /** Where to hold it in a short, wide frame, so the landmark stays clear of the words. The site's own framing for phones. */
  frame: { x: number; y: number; rise: number };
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
