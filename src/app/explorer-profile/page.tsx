import { Metadata } from "next";
import { SITE, assetUrl } from "@/lib/site";
import ExplorerForm from "./ExplorerForm";

export const metadata: Metadata = {
  title: { absolute: "Explorer profile: find your travel style · One X Destiny" },
  description:
    "We're building something exclusive for people who want more than ordinary trips. Tell us what makes you tick, and discover your explorer personality! Early access Batch Nº 001.",
  keywords: [
    "One X Destiny",
    "Explorer Profile",
    "Luxury travel",
    "Founding Explorer",
    "Offbeat destinations",
    "Boutique retreats",
    "Travel wishlist",
    "Private invitations",
    "Experience collector",
  ],
  authors: [{ name: "One X Destiny" }],
  creator: "One X Destiny",
  publisher: "One X Destiny",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: `${SITE.url}/explorer-profile/`,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: `${SITE.url}/explorer-profile/`,
    siteName: "One X Destiny",
    title: "Explorer profile: find your travel style · One X Destiny",
    description:
      "We're building something exclusive for people who want more than ordinary trips. Tell us what makes you tick, and let's discover your explorer personality!",
    images: [
      {
        url: assetUrl("/travel-v2.png"),
        width: 1200,
        height: 630,
        alt: "One X Destiny Explorer Profile",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Explorer profile: find your travel style · One X Destiny",
    description:
      "We're building something exclusive for people who want more than ordinary trips. Unlock priority invitations with One X Destiny.",
    images: [assetUrl("/travel-v2.png")],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE.url}/explorer-profile/#webpage`,
      "url": `${SITE.url}/explorer-profile/`,
      "name": "Explorer profile: find your travel style",
      "description":
        "We're building something exclusive for people who want more than ordinary trips. Tell us what makes you tick, and let's discover your explorer personality!",
      "breadcrumb": {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": `${SITE.url}/`
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Explorer Profile",
            "item": `${SITE.url}/explorer-profile/`
          }
        ]
      },
      "potentialAction": {
        "@type": "RegisterAction",
        "name": "Join Founding Explorer Cohort",
        "target": `${SITE.url}/explorer-profile/`
      }
    }
  ]
};

export default function ExplorerProfilePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ExplorerForm />
    </>
  );
}
