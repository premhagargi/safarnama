import { Metadata } from "next";
import ExplorerForm from "./ExplorerForm";

export const metadata: Metadata = {
  title: "Explorer Profile · Your Next Great Story Starts Here ✨ | ONE-X-DESTINY",
  description:
    "We're building something exclusive for people who want more than ordinary trips. Tell us what makes you tick, and discover your explorer personality! Early access Batch Nº 001.",
  keywords: [
    "ONE-X-DESTINY",
    "Explorer Profile",
    "Luxury travel",
    "Founding Explorer",
    "Offbeat destinations",
    "Boutique retreats",
    "Travel wishlist",
    "Private invitations",
    "Experience collector",
  ],
  authors: [{ name: "ONE-X-DESTINY" }],
  creator: "ONE-X-DESTINY",
  publisher: "ONE-X-DESTINY",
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
    canonical: "https://onexdestiny.com/explorer-profile/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://onexdestiny.com/explorer-profile/",
    siteName: "ONE-X-DESTINY",
    title: "Explorer Profile · Your Next Great Story Starts Here ✨",
    description:
      "We're building something exclusive for people who want more than ordinary trips. Tell us what makes you tick, and let's discover your explorer personality!",
    images: [
      {
        url: "https://onexdestiny.com/travel-v2.png",
        width: 1200,
        height: 630,
        alt: "ONE-X-DESTINY Explorer Profile",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Explorer Profile · Your Next Great Story Starts Here ✨",
    description:
      "We're building something exclusive for people who want more than ordinary trips. Unlock priority invitations with ONE-X-DESTINY.",
    images: ["https://onexdestiny.com/travel-v2.png"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": "https://onexdestiny.com/explorer-profile/#webpage",
      "url": "https://onexdestiny.com/explorer-profile/",
      "name": "Explorer Profile · Your Next Great Story Starts Here ✨ | ONE-X-DESTINY",
      "description":
        "We're building something exclusive for people who want more than ordinary trips. Tell us what makes you tick, and let's discover your explorer personality!",
      "breadcrumb": {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": "https://onexdestiny.com/"
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Explorer Profile",
            "item": "https://onexdestiny.com/explorer-profile/"
          }
        ]
      },
      "potentialAction": {
        "@type": "RegisterAction",
        "name": "Join Founding Explorer Cohort",
        "target": "https://onexdestiny.com/explorer-profile/"
      }
    },
    {
      "@type": "Organization",
      "@id": "https://onexdestiny.com/#organization",
      "name": "ONE-X-DESTINY",
      "url": "https://onexdestiny.com/",
      "logo": "https://onexdestiny.com/travel-v2.png"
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
