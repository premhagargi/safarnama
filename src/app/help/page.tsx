import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { HELP } from "@/data/help";
import { faqLd, pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Help & FAQ — booking, solo travel and the card",
  description: "How ONEX Tours and Vacations work: the difference between them, solo travel, payment, minimum group sizes, the Host and the Destination Card.",
  path: "/help/",
});

export default function HelpPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Help", href: "/help/" }]}
        label="Help & FAQ"
        title={
          <>
            Clear answers, <em className="font-normal italic text-champagne">before you ask.</em>
          </>
        }
        intro="Mystery is for headlines. Logistics, money and safety should never be a guess."
      />
      <section className="surface-paper section">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-20">
          <nav aria-label="Help topics" className="min-w-0 lg:sticky lg:top-28 lg:self-start">
            <ul className="no-scrollbar flex gap-2 overflow-x-auto lg:grid lg:gap-0 lg:overflow-visible">
              {HELP.map((g) => (
                <li key={g.group} className="flex-none">
                  <a href={`#${g.group.toLowerCase().replace(/\W+/g, "-")}`} className="chip chip--paper lg:!min-h-11 lg:!rounded-none lg:!border-0 lg:!border-b lg:!px-0 lg:w-full">
                    {g.group}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="grid gap-16">
            {HELP.map((g) => (
              <section key={g.group} id={g.group.toLowerCase().replace(/\W+/g, "-")} className="grid scroll-mt-32 gap-6">
                <h2 className="t-heading-l">{g.group}</h2>
                <Faq items={g.items} />
              </section>
            ))}
            <section id="contact" className="frame frame--paper grid gap-4 border border-paper-line bg-paper-0 p-8">
              <p className="t-meta text-brass">Contact</p>
              <h2 className="t-heading-l">Still stuck?</h2>
              <p className="measure text-ink-muted">
                Our Expedition Concierge team is here to assist with booking changes, dietary requests, transit delays, or custom queries.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/support/" className="btn btn-primary-paper">
                  Raise a Concierge Ticket →
                </Link>
                <Link href="/enquire/" className="btn btn-ghost-paper">
                  General Enquiry
                </Link>
              </div>
            </section>
          </div>
        </div>
      </section>
      <JsonLd data={faqLd(HELP.flatMap((g) => g.items))} />
    </>
  );
}
