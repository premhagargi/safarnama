import { Metadata } from "next";
import { SITE } from "@/lib/site";
import { ClubHero } from "@/components/club/ClubHero";
import { ClubPerks } from "@/components/club/ClubPerks";
import { ClubTiers } from "@/components/club/ClubTiers";
import { ClubFaq } from "@/components/club/ClubFaq";
import { ClubDeskModal } from "@/components/club/ClubDeskModal";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "One X Destiny Club: member perks and early dates",
  absoluteTitle: true,
  description:
    "Private travel membership earned after your first completed journey: small groups of 20 at most, unlisted seasonal departures, ₹5,000 journey credits, and priority booking.",
  path: "/club/",
  image: "/club/opengraph-image/",
  imageAlt: "The One X Destiny Club",
});

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE.url}/club/#webpage`,
      "url": `${SITE.url}/club/`,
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
            "item": `${SITE.url}/`,
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "The Club",
            "item": `${SITE.url}/club/`,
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
