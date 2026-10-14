/**
 * SEO helpers: one place for titles, canonicals, social cards and JSON-LD.
 *
 * Rules (plan §11):
 *  - Search language lives in <title> and meta description ("Hyderabad
 *    weekend trip from Bengaluru"); page copy keeps the brand voice.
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
import { nextDeparture, priceFrom, tripPath } from "@/data/queries";
import { originName } from "@/data/origins";

export const robots: Metadata["robots"] = INDEXABLE
  ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } }
  : { index: false, follow: false, googleBot: { index: false, follow: false } };

export function pageMetadata({
  title,
  description,
  path,
  image = "/og/default.png",
  type = "website",
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: "website" | "article";
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(path);
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE.name}`;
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
      images: [{ url: image, width: 1200, height: 630, alt: fullTitle }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [image] },
    robots,
  };
}

/* ── JSON-LD builders ─────────────────────────────────────── */

const ORG_ID = `${SITE.url}/#organization`;

export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    "@id": ORG_ID,
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/icon-512.png`,
    slogan: SITE.tagline,
    description: SITE.description,
    areaServed: { "@type": "State", name: "Karnataka" },
    address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressRegion: "Karnataka", addressCountry: "IN" },
    ...(SITE.social.instagram ? { sameAs: [SITE.social.instagram] } : {}),
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE.url}/#website`,
    url: SITE.url,
    name: SITE.name,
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

export function tripLd(trip: Trip, dest: Destination) {
  const url = absoluteUrl(tripPath(trip));
  const next = nextDeparture(trip);
  const base: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    "@id": `${url}#trip`,
    name: trip.name,
    description: trip.seo.description,
    url,
    image: absoluteUrl(`/og/trip-${trip.slug}.png`).replace(/\/$/, ""),
    touristType: trip.bestFor,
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
      address: { "@type": "PostalAddress", addressRegion: dest.region, addressCountry: "IN" },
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
    image: absoluteUrl(`/og/story-${story.slug}.png`).replace(/\/$/, ""),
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
