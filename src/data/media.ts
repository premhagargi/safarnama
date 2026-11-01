/**
 * MEDIA REGISTRY — every photograph and video on the site, in one place.
 *
 * ─────────────────────────────────────────────────────────────────────
 *  HOW TO ADD OR SWAP A PHOTO
 * ─────────────────────────────────────────────────────────────────────
 *  1. Put the file in  public/media/<destination-slug>/   (hero.jpg etc.)
 *  2. Run  node scripts/optimise-media.mjs  — it writes responsive
 *     -640/-1280/-2000 WebP + AVIF variants next to every .jpg.
 *  3. Point the field below at the .jpg. Pages pick up the variants.
 *
 *  `hero`          wide, ~2400×1500   page heroes, wide cards
 *  `heroPortrait`  tall, ~1400×2000   portrait cards, the pinned rail
 *  `gallery`       any ratio          editorial breaks, galleries
 *
 * ─────────────────────────────────────────────────────────────────────
 *  VIDEO SLOTS  ←—— AAMIR: DROP YOUR FILES IN HERE
 * ─────────────────────────────────────────────────────────────────────
 *  Each destination has a `video` slot, currently null. To switch a
 *  destination from a still to moving footage, uncomment its line:
 *
 *      video: "/media/spiti/hero.mp4",   // H.264, 1920×1080 or 1080×1920
 *
 *  The player (components/media/CinematicMedia.tsx) does the rest:
 *  muted + loop + playsinline autoplay, IntersectionObserver so only
 *  on-screen video plays, preload="none" so nothing downloads until it
 *  is near the viewport, the still as a poster frame, and a silent fall
 *  back to the still if the file 404s or autoplay is blocked.
 *
 *  Keep clips short (6–12s), silent, graded a touch dark — they sit
 *  under ivory type. 1080p is plenty; more only costs mobile data.
 * ─────────────────────────────────────────────────────────────────────
 */

import manifest from "./media-manifest.json" with { type: "json" };

export interface MediaCredit {
  author: string;
  source: string;
  url: string;
}

export interface DestinationMedia {
  hero: string | null;
  heroPortrait: string | null;
  gallery: string[];
  /** Looping hero footage. See the note above. */
  video: string | null;
  /** Dominant tone of the still, used for the loading placeholder. */
  tone: string;
  /** Short alt text describing what the photograph actually shows. */
  alt: { hero: string; portrait: string };
  credit: MediaCredit | null;
}

const UNSPLASH: MediaCredit = {
  author: "Unsplash contributors",
  source: "Unsplash",
  url: "https://unsplash.com",
};

export const MEDIA: Record<string, DestinationMedia> = {
  spiti: {
    hero: "/media/spiti/hero.jpg",
    heroPortrait: "/media/spiti/hero-portrait.jpg",
    gallery: [],
    // video: "/media/spiti/hero.mp4",
    video: null,
    tone: "#2a3a52",
    alt: {
      hero: "A painted Buddha statue seen from behind, facing the Spiti mountains under a deep blue sky",
      portrait: "Key Monastery stacked up its hillside above the Spiti river, snow peaks beyond",
    },
    credit: UNSPLASH,
  },
  jaisalmer: {
    hero: "/media/jaisalmer/hero.jpg",
    heroPortrait: "/media/jaisalmer/hero-portrait.jpg",
    gallery: [],
    // video: "/media/jaisalmer/hero.mp4",
    video: null,
    tone: "#c9962f",
    alt: {
      hero: "Three decorated camels resting on the golden dunes of the Thar desert",
      portrait: "The lit sandstone walls of Jaisalmer Fort under the Milky Way",
    },
    credit: UNSPLASH,
  },
  udaipur: {
    hero: "/media/udaipur/hero.jpg",
    heroPortrait: "/media/udaipur/hero-portrait.jpg",
    gallery: ["/media/udaipur/gallery-1.jpg", "/media/udaipur/gallery-2.jpg"],
    // video: "/media/udaipur/hero.mp4",
    video: null,
    tone: "#5b6f84",
    alt: {
      hero: "The City Palace rising from Lake Pichola in golden light, seen from the water",
      portrait: "The Lake Palace framed through a scalloped haveli window",
    },
    credit: UNSPLASH,
  },
  varanasi: {
    hero: "/media/varanasi/hero.jpg",
    heroPortrait: "/media/varanasi/portrait-2.jpg",
    gallery: ["/media/varanasi/portrait-1.jpg"],
    // video: "/media/varanasi/hero.mp4",
    video: null,
    tone: "#3b3a52",
    alt: {
      hero: "Boats moored below the lit ghats of Varanasi at dusk, bathers in the Ganga",
      portrait: "Priests performing the evening Ganga Aarti with oil lamps",
    },
    credit: UNSPLASH,
  },
  kutch: {
    hero: "/media/kutch/hero.jpg",
    heroPortrait: "/media/kutch/hero-portrait.jpg",
    gallery: ["/media/kutch/gallery-1.jpg", "/media/kutch/gallery-2.jpg"],
    // video: "/media/kutch/hero.mp4",
    video: null,
    tone: "#a86a3c",
    alt: {
      hero: "The sun setting over the white salt desert of the Rann of Kutch, figures far out on the crust",
      portrait: "A decorated camel standing on the white salt flats of Kutch",
    },
    credit: UNSPLASH,
  },
  meghalaya: {
    hero: "/media/meghalaya/hero.jpg",
    heroPortrait: "/media/meghalaya/hero-portrait.jpg",
    gallery: [],
    // video: "/media/meghalaya/hero.mp4",
    video: null,
    tone: "#34503a",
    alt: {
      hero: "A double-decker living root bridge spanning a stream in the Meghalaya forest",
      portrait: "A tiered waterfall falling into a turquoise pool in the Khasi hills",
    },
    credit: UNSPLASH,
  },
};

const EMPTY: DestinationMedia = {
  hero: null,
  heroPortrait: null,
  gallery: [],
  video: null,
  tone: "#1d1b17",
  alt: { hero: "", portrait: "" },
  credit: null,
};

export function mediaFor(slug: string): DestinationMedia {
  return MEDIA[slug] ?? EMPTY;
}

/** Best still for the requested orientation, or null to fall back. */
export function stillFor(
  slug: string,
  orientation: "landscape" | "portrait" = "landscape"
): string | null {
  const m = mediaFor(slug);
  return orientation === "portrait" ? m.heroPortrait ?? m.hero : m.hero ?? m.heroPortrait;
}

/** Responsive variants for a .jpg path produced by scripts/optimise-media.mjs. */
export function variants(src: string) {
  const base = src.replace(/\.(jpe?g|png)$/i, "");
  // Only advertise widths that were actually generated for this file.
  const widths = (manifest as Record<string, number[]>)[src] ?? [];
  const set = (ext: "avif" | "webp") => widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");
  return { avif: set("avif"), webp: set("webp"), jpg: src, hasVariants: widths.length > 0 };
}

/** A small, optimised photograph for pickers and thumbnails (falls back to the JPEG). */
export function thumb(slug: string, orientation: "landscape" | "portrait" = "portrait", width = 640): string | null {
  const src = stillFor(slug, orientation);
  if (!src) return null;
  const widths = (manifest as Record<string, number[]>)[src] ?? [];
  return widths.includes(width) ? src.replace(/\.(jpe?g|png)$/i, `-${width}.webp`) : src;
}
