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

export interface Photo {
  src: string;
  alt: string;
}

export interface DestinationMedia {
  hero: string | null;
  heroPortrait: string | null;
  /** Full-screen covers on phones, when the tall photo above hides the landmark there. */
  coverPhone?: string;
  /**
   * How far a full-screen cover moves the photo up, as a share of the screen's
   * height, so the landmark sits in the clear part above the words.
   */
  lift?: { phone: number; wide: number };
  gallery: Array<string | Photo>;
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
    gallery: [
      { src: "https://images.unsplash.com/photo-1673246239376-f3c01a13bab0?auto=format&fit=crop&w=1600&q=80", alt: "Key Monastery stacked on a snow-patched hillside under a deep blue sky" },
      { src: "https://images.unsplash.com/photo-1617159156637-dfb8655c9f95?auto=format&fit=crop&w=1600&q=80", alt: "Dhankar village and its monastery on the crags above the Spiti river" },
    ],
    // video: "/media/spiti/hero.mp4",
    video: null,
    lift: { phone: 0.32, wide: 0.45 },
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
    // The wide photo cut tall, with plain sand carried on below for the words.
    coverPhone: "/media/jaisalmer/cover-phone.jpg",
    gallery: [
      { src: "https://images.unsplash.com/photo-1767725885743-d3c4f8c2d570?auto=format&fit=crop&w=1600&q=80", alt: "Carved sandstone balconies of the Patwa havelis in Jaisalmer" },
      { src: "https://images.unsplash.com/photo-1654245363109-b873bb61b2fa?auto=format&fit=crop&w=1600&q=80", alt: "Three saddled camels resting on the sand near Jaisalmer" },
    ],
    // video: "/media/jaisalmer/hero.mp4",
    video: null,
    lift: { phone: 0, wide: 0.35 },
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
    coverPhone: "/media/udaipur/cover-phone.jpg",
    gallery: ["/media/udaipur/gallery-1.jpg", "/media/udaipur/gallery-2.jpg"],
    // video: "/media/udaipur/hero.mp4",
    video: null,
    lift: { phone: 0.12, wide: 0.15 },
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
    gallery: [
      "/media/varanasi/portrait-1.jpg",
      { src: "https://images.unsplash.com/photo-1561359313-0639aad49ca6?auto=format&fit=crop&w=1600&q=80", alt: "Boats on the Ganges below the stone ghats and temples of Varanasi" },
    ],
    // video: "/media/varanasi/hero.mp4",
    video: null,
    lift: { phone: 0, wide: 0.3 },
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
    lift: { phone: 0.4, wide: 0.4 },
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
    gallery: [
      { src: "https://images.unsplash.com/photo-1685346388921-26dd3ae934be?auto=format&fit=crop&w=1600&q=80", alt: "Nohkalikai Falls dropping into a green pool, seen through cloud" },
      { src: "https://images.unsplash.com/photo-1552985721-bb190b807a1c?auto=format&fit=crop&w=1600&q=80", alt: "A wooden boat with passengers on the clear Umngot river at Dawki" },
    ],
    // video: "/media/meghalaya/hero.mp4",
    video: null,
    lift: { phone: 0.25, wide: 0.1 },
    tone: "#34503a",
    alt: {
      hero: "A double-decker living root bridge spanning a stream in the Meghalaya forest",
      portrait: "A tiered waterfall falling into a turquoise pool in the Khasi hills",
    },
    credit: UNSPLASH,
  },
  thailand: {
    hero: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=1920&q=80",
    heroPortrait: "https://images.unsplash.com/photo-1506665531195-3566af2b4dfa?auto=format&fit=crop&ar=3:4&w=1200&q=80",
    coverPhone: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&crop=focalpoint&fp-x=0.78&ar=3:4&w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=1200&q=80",
      { src: "https://images.unsplash.com/photo-1664542777435-be75eb20ecd5?auto=format&fit=crop&w=1600&q=80", alt: "Longtail boats on Railay Beach below tall limestone cliffs" },
    ],
    video: null,
    lift: { phone: 0.12, wide: 0.12 },
    tone: "#0e7072",
    alt: {
      hero: "Limestone karsts and turquoise waters of Phang Nga Bay, Thailand",
      portrait: "The golden spires of Wat Arun at twilight along Bangkok's Chao Phraya river",
    },
    credit: UNSPLASH,
  },
  dubai: {
    hero: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1920&q=80",
    heroPortrait: "https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?auto=format&fit=crop&w=1200&q=80",
      { src: "https://images.unsplash.com/photo-1705291700057-bcb1d22dc18c?auto=format&fit=crop&w=1600&q=80", alt: "A camel on the dunes of the Mleiha desert at sunset" },
    ],
    video: null,
    lift: { phone: 0.3, wide: 0.05 },
    tone: "#c79d4c",
    alt: {
      hero: "Burj Khalifa and the illuminated Dubai Marina skyline at dusk",
      portrait: "The glowing Burj Al Arab on the Jumeirah coast under sunset light",
    },
    credit: UNSPLASH,
  },
  malaysia: {
    hero: "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=1920&q=80",
    // The towers again, cropped tall for phones.
    heroPortrait: "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&ar=3:4&w=1200&q=80",
    gallery: [
      { src: "https://images.unsplash.com/photo-1582729845428-af749b248d56?auto=format&fit=crop&w=1600&q=80", alt: "The curved Langkawi Sky Bridge over forested peaks" },
      { src: "https://images.unsplash.com/photo-1589304122321-2344bad22557?auto=format&fit=crop&w=1600&q=80", alt: "The golden Murugan statue and painted stairs at Batu Caves" },
    ],
    video: null,
    tone: "#2a6a4e",
    alt: {
      hero: "Petronas Twin Towers illuminated against the Kuala Lumpur twilight sky",
      portrait: "Petronas Twin Towers lit up at dusk in Kuala Lumpur",
    },
    credit: UNSPLASH,
  },
  singapore: {
    hero: "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1920&q=80",
    heroPortrait: "https://images.unsplash.com/photo-1508964942454-1a56651d54ac?auto=format&fit=crop&w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1565967511849-76a60a516170?auto=format&fit=crop&w=1200&q=80",
      { src: "https://images.unsplash.com/photo-1768021807795-08e43cfceb8d?auto=format&fit=crop&w=1600&q=80", alt: "The misty planted mountain and walkway inside the Cloud Forest dome" },
    ],
    video: null,
    lift: { phone: 0.12, wide: 0 },
    tone: "#3d6b5a",
    alt: {
      hero: "Marina Bay Sands and Singapore skyline illuminated across the bay",
      portrait: "Glowing Supertree Grove at Gardens by the Bay in Singapore",
    },
    credit: UNSPLASH,
  },
  vietnam: {
    hero: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1920&q=80",
    heroPortrait: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&crop=focalpoint&fp-x=0.6&ar=3:4&w=1200&q=80",
    coverPhone: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&crop=focalpoint&fp-x=0.68&ar=3:4&w=1200&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80",
      { src: "https://images.unsplash.com/photo-1787058218898-50204db1f92b?auto=format&fit=crop&w=1600&q=80", alt: "A busy Hoi An street strung with red lanterns" },
    ],
    video: null,
    lift: { phone: 0.2, wide: 0.2 },
    tone: "#356859",
    alt: {
      hero: "Misty emerald waters and towering limestone karsts of Ha Long Bay, Vietnam",
      portrait: "Lantern-lit wooden sampan boats along the Thu Bon river in Hoi An",
    },
    credit: UNSPLASH,
  },
};

const EMPTY: DestinationMedia = {
  hero: null,
  heroPortrait: null,
  gallery: [],
  video: null,
  tone: "#f2e6d7",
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

/**
 * Every still for a destination, in the order the trip gallery shows them:
 * hero, gallery, then the portrait crop. Duplicates are dropped.
 */
export function photosFor(slug: string, city: string): Photo[] {
  const m = mediaFor(slug);
  const all = [
    m.hero ? { src: m.hero, alt: m.alt.hero || city } : null,
    ...m.gallery.map((g, i) => (typeof g === "string" ? { src: g, alt: `${city}, photo ${i + 2}` } : g)),
    m.heroPortrait ? { src: m.heroPortrait, alt: m.alt.portrait || city } : null,
  ];
  const seen = new Set<string>();
  return all.filter((p): p is Photo => {
    // The same photo in another crop is still the same photo.
    const id = p?.src.split("?")[0];
    if (!p || !id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** Responsive variants for a .jpg path produced by scripts/optimise-media.mjs. */
export function variants(src: string) {
  // Unsplash resizes on request, so a phone never downloads the desktop file.
  if (src.startsWith("https://images.unsplash.com/")) {
    const at = (w: number) => {
      const u = new URL(src);
      u.searchParams.delete("auto");
      u.searchParams.set("fm", "webp");
      u.searchParams.set("w", String(w));
      return `${u.href} ${w}w`;
    };
    return { avif: "", webp: [640, 1080, 1600, 2000].map(at).join(", "), jpg: src, hasVariants: true };
  }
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

const MATCH_STOP = new Set("the and of in on at to with by for from your our day night walk tour trail".split(" "));
const matchWords = (s: string) =>
  s.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !MATCH_STOP.has(w));

/**
 * A photo for each highlight, chosen by the words its caption shares with the highlight,
 * never the same photo twice. Returns null unless every highlight has its own fitting photo,
 * so a row never mixes a matching picture with an unrelated one.
 */
export function photosForHighlights(items: { name: string; line: string }[], photos: Photo[]): Photo[] | null {
  const used = new Set<string>();
  const picked: Photo[] = [];
  for (const item of items) {
    const want = new Set(matchWords(`${item.name} ${item.line}`));
    let best: { photo: Photo; score: number } | null = null;
    for (const photo of photos) {
      if (used.has(photo.src)) continue;
      const score = matchWords(photo.alt).filter((w) => want.has(w)).length;
      if (score > 0 && (!best || score > best.score)) best = { photo, score };
    }
    if (!best) return null;
    used.add(best.photo.src);
    picked.push(best.photo);
  }
  return picked;
}
