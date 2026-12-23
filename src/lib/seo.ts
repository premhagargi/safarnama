/**
 * SEO helpers: one place for titles, canonicals, social cards and JSON-LD.
 *
 * Rules (plan §11):
 *  - Search language lives in <title> and meta description ("Hyderabad
 *    Spiti tour from Delhi"); page copy keeps the brand voice.
 *  - Structured data describes only what the public half of a page shows.
 *    Unlocked details (hotel names, every date) never go in JSON-LD.
 *  - Offers (price) are emitted only for non-provisional trips, so
 *    placeholder prices can never reach Google.
 *  - While INDEXABLE is false every page is noindex and robots.txt
 *    disallows all — the preview build stays out of search.
 */
import type { Metadata } from "next";
import { INDEXABLE, SITE, absoluteUrl } from "./site";
import type { Destination, FaqItem, Story, Trip } from "@/data/types";
import { stillFor } from "@/data/media";
import { nextDeparture, priceFrom, tripPath } from "@/data/queries";
import { originName } from "@/data/origins";

export const robots: Metadata["robots"] = INDEXABLE
  ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } }
  : { index: false, follow: false, googleBot: { index: false, follow: false } };

export function pageMetadata({
  title,
  description,
  path,
  image = SITE_CARD,
  imageAlt,
  type = "website",
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  /**
   * The link preview. Defaults to the site's card. Pages with their own card pass its address
   * (see ogCard), written with the trailing slash so apps get the picture without a redirect.
   */
  image?: string;
  imageAlt?: string;
  type?: "website" | "article";
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(path);
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE.name}`;
  const alt = imageAlt ?? fullTitle;
  const isCard = image.includes("opengraph-image");
  const images = { images: [{ url: image, width: 1200, height: 630, alt, ...(isCard ? { type: "image/jpeg" } : {}) }] };
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages: { "en-IN": url } },
    openGraph: {
      type,
      url,
      title: fullTitle,
      description,
      siteName: SITE.name,
      locale: SITE.locale,
      ...images,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [{ url: image, alt }] },
    robots,
  };
}

/** The site-wide preview card, from src/app/opengraph-image.tsx. */
export const SITE_CARD = "/opengraph-image/";

/** A page's own preview card, from the opengraph-image file next to it. */
export function ogCard(path: string): string {
  return `${path.endsWith("/") ? path : `${path}/`}opengraph-image/card/`;
}

/* ── JSON-LD builders ─────────────────────────────────────── */

const ORG_ID = `${SITE.url}/#organization`;
const SOCIAL = Object.values(SITE.social).filter((u): u is string => Boolean(u));

export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    "@id": ORG_ID,
    name: SITE.name,
    alternateName: SITE.alternateNames,
    url: SITE.url,
    logo: `${SITE.url}/icon-512.png`,
    slogan: SITE.tagline,
    description: SITE.description,
    areaServed: { "@type": "Country", name: "India" },
    telephone: SITE.contact.phone.e164,
    address: {
      "@type": "PostalAddress",
      streetAddress: SITE.office.street,
      addressLocality: SITE.office.locality,
      addressRegion: SITE.office.region,
      postalCode: SITE.office.postalCode,
      addressCountry: SITE.office.country,
    },
    ...(SOCIAL.length ? { sameAs: SOCIAL } : {}),
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE.url}/#website`,
    url: `${SITE.url}/`,
    name: SITE.name,
    alternateName: SITE.alternateNames,
    inLanguage: "en-IN",
    publisher: { "@id": ORG_ID },
  };
}

export function breadcrumbLd(items: { name: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.href),
    })),
  };
}

/** Country of each place abroad, for structured data. Places in India are left out and default to IN. */
const COUNTRY: Record<string, string> = { thailand: "TH", dubai: "AE", malaysia: "MY", singapore: "SG", vietnam: "VN" };

export function tripLd(trip: Trip, dest: Destination) {
  const url = absoluteUrl(tripPath(trip));
  const next = nextDeparture(trip);
  const still = stillFor(trip.destination, "landscape");
  const resolvedImageUrl = still ? (still.startsWith("http") ? still : absoluteUrl(still).replace(/\/$/, "")) : undefined;
  const base: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    "@id": `${url}#trip`,
    name: trip.name,
    description: trip.seo.description,
    url,
    ...(resolvedImageUrl ? { image: resolvedImageUrl } : {}),
    touristType: trip.bestFor,
    ...(trip.days ? { duration: `P${trip.days}D` } : {}),
    provider: { "@id": ORG_ID },
    // Public half only: day titles, never timings or hotel names.
    itinerary: {
      "@type": "ItemList",
      numberOfItems: trip.itinerary.length,
      itemListElement: trip.itinerary.map((d) => ({
        "@type": "ListItem",
        position: d.day,
        item: { "@type": "TouristDestination", name: `Day ${d.day}: ${d.title}` },
      })),
    },
    subjectOf: {
      "@type": "TouristDestination",
      name: dest.city,
      address: { "@type": "PostalAddress", addressRegion: dest.region, addressCountry: COUNTRY[dest.slug] ?? "IN" },
    },
  };
  if (!trip.provisional && next) {
    base.offers = {
      "@type": "Offer",
      price: priceFrom(trip),
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      validFrom: new Date().toISOString().slice(0, 10),
      url,
      availabilityStarts: next.departure.start,
      areaServed: originName(next.origin.city),
    };
  }
  return base;
}

function storyImage(story: Story) {
  const still = stillFor(story.destination, "landscape");
  if (!still) return {};
  return { image: still.startsWith("http") ? still : absoluteUrl(still).replace(/\/$/, "") };
}

export function articleLd(story: Story) {
  const url = absoluteUrl(`/stories/${story.slug}/`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: story.title,
    description: story.dek,
    datePublished: story.published,
    dateModified: story.published,
    author: { "@type": "Organization", name: story.author },
    publisher: { "@id": ORG_ID },
    mainEntityOfPage: url,
    ...storyImage(story),
    inLanguage: "en-IN",
  };
}

export function faqLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function itemListLd(name: string, items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: absoluteUrl(it.url) })),
  };
}
