import { PageHero } from "@/components/layout/PageHero";
import { TripListing } from "@/components/trip/TripListing";
import { JsonLd } from "@/components/seo/JsonLd";
import { getDestination } from "@/data/destinations";
import { tripPath, tripsByType } from "@/data/queries";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Guided group Tours from Bengaluru and Karnataka",
  description:
    "Guided 2–4 day group Tours from Bengaluru, Mysuru, Hubballi, Belagavi and Mangaluru: fixed itineraries, overnight transit, a Host throughout and a numbered card at the end.",
  path: "/tours/",
});

export default function ToursPage() {
  const trips = tripsByType("tour");
  return (
    <>
      <PageHero
        crumbs={[{ name: "Tours", href: "/tours/" }]}
        label={`${String(trips.length).padStart(2, "0")} Tours · Karnataka departures`}
        title={
          <>
            Tours. <em className="font-normal italic text-champagne">Two to four days, no planning.</em>
          </>
        }
        intro="Guided group trips on a fixed itinerary. Overnight transit from your city, a Host on the ground from Assembly to the last dinner, and a numbered card to keep."
        art={getDestination("hampi")}
      />
      <section className="surface-paper section !pt-12">
        <div className="wrap">
          <TripListing trips={trips} showLength={false} />
        </div>
      </section>
      <JsonLd data={itemListLd("ONEX Tours", trips.map((t) => ({ name: t.name, url: tripPath(t) })))} />
    </>
  );
}
