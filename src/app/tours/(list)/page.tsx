import { PageHero } from "@/components/layout/PageHero";
import { TripListing } from "@/components/trip/TripListing";
import { SkeletonGate } from "@/components/ui/SkeletonGate";
import { JsonLd } from "@/components/seo/JsonLd";
import { tripPath, tripsByType } from "@/data/queries";
import { countWord } from "@/lib/leave";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Guided group Tours across India",
  description:
    "Guided small-group Tours to Spiti, Jaisalmer, Varanasi and the Rann of Kutch from Delhi, Mumbai, Bengaluru, Hyderabad and Kolkata: fixed itineraries, transit from your city, a Host throughout and a numbered card at the end.",
  path: "/tours/",
});

export default function ToursPage() {
  const trips = tripsByType("tour");
  return (
    <>
      <PageHero
        tone="sky"
        crumbs={[{ name: "Tours", href: "/tours/" }]}
        title={<>{countWord(trips.length)} hosted tours.</>}
        intro="Ten to twenty people, transport from your city, and one host from the first meeting to the last dinner."
      />
      <section className="surface-paper relative pb-20 pt-8 lg:pb-28 lg:pt-12">
        <SkeletonGate variant="trip-listing" />
        <div className="wrap px-5 md:px-8 xl:px-14">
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
