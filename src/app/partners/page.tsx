import { PageHero } from "@/components/layout/PageHero";
import { PartnerApply } from "@/components/forms/PartnerApply";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { Rows, SplitSection } from "@/components/ui/Rows";
import { ORIGINS } from "@/data/origins";
import { DESTINATIONS, getDestination } from "@/data/destinations";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Partner with One X Destiny — stays, food and experiences",
  description:
    "Run a hotel, homestay, spa, restaurant, transport service or activity in or near Spiti, Rajasthan, Varanasi, Kutch or Meghalaya? Tell us about it. Approved partners appear in One X Destiny itineraries.",
  path: "/partners/",
});

const CATEGORIES = [
  ["Stays", "Boutique hotels, heritage houses, estate bungalows, lodges, homestays"],
  ["Food", "Restaurants, home kitchens, cafés and cooks with a story"],
  ["Wellness", "Spas and treatment houses"],
  ["Transport", "Coaches, tempo travellers and car services"],
  ["Activities", "Guides, naturalists, boats, walks and workshops"],
] as const;

const STEPS = [
  ["Tell us", "A short form: who you are, what you do and where."],
  ["We look", "The team checks your business, and may ask for more or come and see it."],
  ["You’re in", "You become a partner for stays, meals, transport or activities."],
  ["On the trip", "We add you to the trips that fit, and photograph you properly."],
] as const;

const TERMS = [
  "We take or edit every photo ourselves, so you look as good as you are.",
  "Partners aren’t listed on the site. Guests meet you as part of the trip.",
  "Guests pay One X Destiny. We agree the terms with you directly.",
];

export default function PartnersPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Partners", href: "/partners/" }]}
        title="Be part of the trip."
        intro="We build trips around places that are good at what they do. If that’s you, tell us about your business."
        art={getDestination("kutch")}
        tone="honey"
      />
      <SplitSection id="kinds" title="Who we work with">
        <Rows items={CATEGORIES} />
      </SplitSection>
      <section aria-labelledby="works-h" className="bg-paper-0">
        <div className="oxd-hill bg-sage-soft">
          <div className="wrap grid gap-10 px-5 py-20 md:px-8 lg:gap-14 lg:py-32 xl:px-14">
            <h2 id="works-h" className="h-section text-ink">How it works</h2>
            <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
              {STEPS.map(([k, v]) => (
                <li key={k} className="grid content-start gap-1.5">
                  <h3 className="text-xl font-bold leading-snug tracking-[-0.02em] text-ink">{k}</h3>
                  <p className="text-base leading-normal text-ink-soft">{v}</p>
                </li>
              ))}
            </ol>
            <ul className="grid gap-4 border-t border-ink/10 pt-8 md:grid-cols-3 md:gap-10 lg:pt-10">
              {TERMS.map((x) => (
                <li key={x} className="flex items-start gap-3 text-base leading-snug text-ink">
                  <HouseIcon name="check" size={20} className="mt-px flex-none text-crimson" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <div id="apply" className="scroll-mt-20">
        <SplitSection id="apply-form" title="Tell us about your business" intro="We read every application and reply within seven working days.">
          <PartnerApply
            categories={CATEGORIES.map(([k]) => k)}
            places={[...new Set([...ORIGINS.map((o) => o.name), ...DESTINATIONS.map((d) => d.city)])]}
          />
        </SplitSection>
      </div>
    </>
  );
}
