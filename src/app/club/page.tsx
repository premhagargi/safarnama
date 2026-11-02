import { Metadata } from "next";
import { ClubHero } from "@/components/club/ClubHero";
import { ClubManifesto } from "@/components/club/ClubManifesto";
import { ClubPerks } from "@/components/club/ClubPerks";
import { ClubTiers } from "@/components/club/ClubTiers";
import { ClubArtefacts } from "@/components/club/ClubArtefacts";
import { ClubDesk } from "@/components/club/ClubDesk";
import { ClubFaq } from "@/components/club/ClubFaq";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "The ONEX Club — Private Travel Society & Member Privileges",
  description:
    "An intimate membership for deliberate travellers. Earned on the road after your first completed journey: small cohorts of 8–12, unlisted seasonal departures, boutique room upgrades, ₹5,000 journey credits, and a solid milled brass tag.",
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
      "name": "The ONEX Club — Private Travel Society & Member Privileges",
      "description":
        "An intimate membership for deliberate travellers. Real perks, unlisted departures, and bespoke on-ground privileges across India.",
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="min-h-screen">
        <ClubHero />
        <ClubManifesto />
        <ClubPerks />
        <ClubTiers />
        <ClubArtefacts />
        <ClubDesk />
        <ClubFaq />
      </main>
    </>
  );
}
