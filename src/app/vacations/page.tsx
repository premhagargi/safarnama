import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { MobileMenuTrigger } from "@/components/layout/SiteHeader";
import { TripListing } from "@/components/trip/TripListing";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { JsonLd } from "@/components/seo/JsonLd";
import { tripPath, tripsByType } from "@/data/queries";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Stay-led Vacations in Udaipur, Meghalaya and Rajasthan",
  description:
    "Longer, stay-focused holidays on fixed dates: a lake-facing haveli suite on Pichola, eight nights walking the Khasi hills, a fort and a lake in Rajasthan. You make your own way; the arranging is done.",
  path: "/vacations/",
});

export default function VacationsPage() {
  const trips = tripsByType("vacation");
  return (
    <>
      <section className="surface-paper relative pt-5 pb-16 sm:pt-7 lg:pt-8">
        <SkeletonGate variant="trip-listing" />
        <div className="wrap grid gap-6">
          <div className="grid gap-1.5 border-b border-paper-line pb-5">
            <div className="flex items-center justify-between gap-3">
              <Breadcrumbs items={[{ name: "Vacations", href: "/vacations/" }]} tone="paper" />
              <MobileMenuTrigger variant="pill" />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
              <h1 className="t-heading-l text-ink">Stay-led Vacations</h1>
              <p className="t-meta text-crimson">
                {String(trips.length).padStart(2, "0")} Vacations · Fixed dates
              </p>
            </div>
            <p className="t-body-sm text-ink-muted max-w-2xl">
              Five to eight nights somewhere remarkable. Arranged mornings, unhurried afternoons, and a numbered card to keep.
            </p>
          </div>

          <TripListing trips={trips} showLength={false} />
        </div>
      </section>
      <JsonLd
        data={itemListLd(
          "One X Destiny Vacations — stay-led trips",
          trips.map((t) => ({ name: t.name, url: tripPath(t) }))
        )}
      />
    </>
  );
}
