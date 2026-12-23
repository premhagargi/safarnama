import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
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
        title={
          <>
            Tell us where you would like to be.
          </>
        }
        intro="Not sure which place, which dates, or whether a trip suits you? Ask, and a real person writes back, usually within a day."
        art={getDestination(trip?.destination ?? "meghalaya")}
      />
      <section className="bg-paper-0 pb-20 pt-10 lg:pb-32 lg:pt-16">
        <div className="wrap grid items-start gap-14 px-5 md:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-24 xl:px-14">
          <EnquiryForm id="enquire-page" tripSlug={trip?.slug} trips={enquiryTrips()} places={enquiryPlaces()} />
          <aside className="grid content-start gap-5 rounded-[32px] bg-honey-soft p-6 sm:p-8 lg:sticky lg:top-24">
            <h2 className="text-2xl font-bold leading-tight tracking-[-0.03em] text-ink">Rather talk?</h2>
            <a href={`tel:${supportPhone().e164}`} className="tnum inline-flex min-h-12 items-center gap-2.5 justify-self-start rounded-full bg-paper-0 pl-5 pr-6 text-base font-semibold text-ink transition-colors hover:bg-white">
              <HouseIcon name="phone" size={20} />
              {supportPhone().display}
            </a>
            <dl className="grid gap-3 text-base leading-normal text-ink">
              {SITE.contact.whatsapp ? <div><dt className="text-ink-soft">WhatsApp</dt><dd>{SITE.contact.whatsapp}</dd></div> : null}
              {SITE.contact.email ? <div><dt className="text-ink-soft">Email</dt><dd className="break-all">{SITE.contact.email}</dd></div> : null}
              <div><dt className="text-ink-soft">Office</dt><dd className="max-w-[34ch]">{officeAddress()}</dd></div>
            </dl>
          </aside>
        </div>
      </section>
    </>
  );
}
