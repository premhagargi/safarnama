import { PageHero } from "@/components/layout/PageHero";
import { TripListing } from "@/components/trip/TripListing";
import { JsonLd } from "@/components/seo/JsonLd";
import { getDestination } from "@/data/destinations";
import { tripPath, tripsByType } from "@/data/queries";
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
        crumbs={[{ name: "Tours", href: "/tours/" }]}
        label={`${String(trips.length).padStart(2, "0")} Tours · Fixed dates`}
        title={
          <>
            Tours. <em className="font-normal italic text-champagne">Guided, small, unhurried.</em>
          </>
        }
        intro="Group journeys on a fixed itinerary. Transit from your city, a Host on the ground from Assembly to the last dinner, and a numbered card to keep."
        art={getDestination("spiti")}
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
