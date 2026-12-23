import { PageHero } from "@/components/layout/PageHero";
import { TripListing } from "@/components/trip/TripListing";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { JsonLd } from "@/components/seo/JsonLd";
import { tripPath, tripsByType } from "@/data/queries";
import { countWord } from "@/lib/leave";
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
      <PageHero
        tone="honey"
        crumbs={[{ name: "Vacations", href: "/vacations/" }]}
        title={<>{countWord(trips.length)} vacations, one great stay each.</>}
        intro="Five to eight nights somewhere remarkable, on fixed dates. You make your own way there, and we arrange the rest."
      />
      <section className="surface-paper relative pb-20 pt-8 lg:pb-28 lg:pt-12">
        <SkeletonGate variant="trip-listing" />
        <div className="wrap px-5 md:px-8 xl:px-14">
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
