import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { MobileMenuTrigger } from "@/components/layout/SiteHeader";
import { TripListing } from "@/components/trip/TripListing";
import { JsonLd } from "@/components/seo/JsonLd";
import { tripPath, tripsByType } from "@/data/queries";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Small-group tours in India and abroad",
  description:
    "Group tours on fixed dates: Spiti, Jaisalmer, Varanasi and the Rann of Kutch in India, and Thailand, Dubai, Malaysia, Singapore and Vietnam abroad. Small groups.",
  path: "/tours/",
  image: "/tours/opengraph-image/",
  imageAlt: "Small-group tours in India and abroad with One X Destiny",
});

export default function ToursPage() {
  const trips = tripsByType("tour");
  return (
    <>
      <section className="surface-paper relative pt-5 pb-16 sm:pt-7 lg:pt-8">
        <div className="wrap grid gap-6">
          <div className="grid gap-1.5 border-b border-paper-line pb-5">
            <div className="flex items-center justify-between gap-3">
              <Breadcrumbs items={[{ name: "Tours", href: "/tours/" }]} tone="paper" />
              <MobileMenuTrigger variant="pill" />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
              <h1 className="t-heading-l text-ink">Guided Group Tours</h1>
              <p className="t-meta text-crimson">
                {String(trips.length).padStart(2, "0")} Tours · Hosted, fixed dates
              </p>
            </div>
            <p className="t-body-sm text-ink-muted max-w-2xl">
              Ten to twenty members, transit from your city, and one Host from assembly to the last dinner.
            </p>
          </div>

          <TripListing trips={trips} showLength={false} />
        </div>
      </section>
      <JsonLd
        data={itemListLd(
          "One X Destiny Tours — hosted group trips",
          trips.map((t) => ({ name: t.name, url: tripPath(t) }))
        )}
      />
    </>
  );
}
