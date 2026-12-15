import { Metadata } from "next";
import { ClubHero } from "@/components/club/ClubHero";
import { ClubPerks } from "@/components/club/ClubPerks";
import { ClubTiers } from "@/components/club/ClubTiers";
import { ClubFaq } from "@/components/club/ClubFaq";
import { ClubDeskModal } from "@/components/club/ClubDeskModal";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "The One X Destiny Club — Member Privileges & Priority Departures",
  description:
    "Private travel membership earned after your first completed journey: small groups of 20 at most, unlisted seasonal departures, ₹5,000 journey credits, and priority booking.",
  path: "/club/",
  image: "/media/club-hero-bg.webp",
});

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": "https://onexdestiny.com/club/#webpage",
      "url": "https://onexdestiny.com/club/",
      "name": "The One X Destiny Club — Member Privileges & Priority Departures",
      "description":
        "Private travel membership earned after your first completed journey: small groups of 20 at most, unlisted seasonal departures, ₹5,000 journey credits, and priority booking.",
      "breadcrumb": {
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": "https://onexdestiny.com/",
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "The Club",
            "item": "https://onexdestiny.com/club/",
          },
        ],
      },
    },
  ],
};

export default function ClubPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="min-h-screen">
        <ClubHero />
        <ClubPerks />
        <ClubTiers />
        <ClubFaq />
        <ClubDeskModal />
      </div>
    </>
  );
}
