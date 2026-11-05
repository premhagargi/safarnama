import { PageHero } from "@/components/layout/PageHero";
import { TripListing } from "@/components/trip/TripListing";
import { JsonLd } from "@/components/seo/JsonLd";
import { getDestination } from "@/data/destinations";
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
      <PageHero
        crumbs={[{ name: "Escapes", href: "/vacations/" }]}
        label={`The Collection · ${String(trips.length).padStart(2, "0")} Escapes · Stay-led`}
        title={
          <>
            Escapes. <em className="font-normal italic text-champagne">Built around the stay.</em>
          </>
        }
        intro="Five to eight nights somewhere remarkable, on fixed dates. A few arranged mornings, long empty afternoons, and a card at the end. You make your own way; the arranging is done."
        art={getDestination("udaipur")}
      />
      <section className="surface-paper section !pt-12">
        <div className="wrap">
          <TripListing trips={trips} showLength={false} />
        </div>
      </section>
      <JsonLd data={itemListLd("ONEX Escapes — stay-led vacations", trips.map((t) => ({ name: t.name, url: tripPath(t) })))} />
    </>
  );
}
