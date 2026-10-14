import { PageHero } from "@/components/layout/PageHero";
import { TripListing } from "@/components/trip/TripListing";
import { JsonLd } from "@/components/seo/JsonLd";
import { getDestination } from "@/data/destinations";
import { tripPath, tripsByType } from "@/data/queries";
import { itemListLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Vacations from Bengaluru — Coorg, Kabini, Kerala",
  description:
    "Longer, stay-focused holidays on fixed dates: a coffee-estate bungalow in Coorg, a river lodge at Kabini, a canal house in Alappuzha. A few guided mornings, the rest is yours.",
  path: "/vacations/",
});

export default function VacationsPage() {
  const trips = tripsByType("vacation");
  return (
    <>
      <PageHero
        crumbs={[{ name: "Vacations", href: "/vacations/" }]}
        label={`${String(trips.length).padStart(2, "0")} Vacations · Stay-led`}
        title={
          <>
            Vacations. <em className="font-normal italic text-champagne">Built around the stay.</em>
          </>
        }
        intro="Four to six nights somewhere remarkable, on fixed dates and a fixed price. A few guided mornings, long empty afternoons, and a card at the end."
        art={getDestination("coorg")}
      />
      <section className="surface-paper section !pt-12">
        <div className="wrap">
          <TripListing trips={trips} showLength={false} />
        </div>
      </section>
      <JsonLd data={itemListLd("ONEX Vacations", trips.map((t) => ({ name: t.name, url: tripPath(t) })))} />
    </>
  );
}
