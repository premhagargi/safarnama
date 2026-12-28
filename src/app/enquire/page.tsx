import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { PageHero } from "@/components/layout/PageHero";
import { getDestination } from "@/data/destinations";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { allTrips } from "@/data/queries";
import { pageMetadata } from "@/lib/seo";
import { SITE, officeAddress, supportPhone } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Enquire — ask us about a trip",
  description: "Tell us where you would like to be and when you are free. A person, not a form, will write back, usually within a day.",
  path: "/enquire/",
});

export default async function EnquirePage({ searchParams }: { searchParams: Promise<{ trip?: string }> }) {
  const sp = await searchParams;
  const trip = allTrips().find((t) => t.slug === sp.trip);

  return (
    <>
      <PageHero
        crumbs={[{ name: "Enquire", href: "/enquire/" }]}
        label={trip ? `About ${trip.name}` : "Plan a trip"}
        title={
          <>
            Tell us where you would <em className="font-normal italic text-champagne">like to be.</em>
          </>
        }
        intro="Not sure which place, which dates, or whether a trip suits you? Ask. A person, not a form, will write back, usually within a day."
        art={getDestination(trip?.destination ?? "meghalaya")}
      />
      <section className="surface-paper section !pt-12">
        <div className="wrap grid items-start gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <div className="grid content-start gap-6 text-ink-muted">
            <p className="measure text-[1.0625rem] leading-relaxed">
              We read every enquiry. Tell us what you can: dates, who is travelling, anything about food or pace. The more we know, the more useful the reply.
            </p>
            <ul className="grid gap-2 border-t border-paper-line pt-6">
              <li>
                Call ·{" "}
                <a href={`tel:${supportPhone().e164}`} className="tnum text-ink underline-offset-4 hover:underline">
                  {supportPhone().display}
                </a>
              </li>
              {SITE.contact.whatsapp ? <li>WhatsApp · <span className="text-ink">{SITE.contact.whatsapp}</span></li> : null}
              {SITE.contact.email ? <li>Email · <span className="text-ink">{SITE.contact.email}</span></li> : null}
              <li>Office · <span className="text-ink">{officeAddress()}</span></li>
            </ul>
          </div>
          <div className="oxd-card">
            <div className="oxd-card__surface border border-paper-line/45 p-5 sm:p-8">
              <EnquiryForm id="enquire-page" tripSlug={trip?.slug} trips={enquiryTrips()} places={enquiryPlaces()} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
