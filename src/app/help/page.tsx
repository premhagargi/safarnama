import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { Faq } from "@/components/ui/Faq";
import { HELP } from "@/data/help";
import { faqLd, pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Help & FAQ — booking, solo travel and the card",
  description: "How One X Destiny Tours and Vacations work: the difference between them, solo travel, payment, minimum group sizes, the Host and the Destination Card.",
  path: "/help/",
});

export default function HelpPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Help", href: "/help/" }]}
        title={
          <>
            Clear answers, before you ask.
          </>
        }
        intro="Booking, money, safety and the small things people ask before they go."
      />
      <section className="bg-paper-0 pb-20 pt-6 lg:pb-32 lg:pt-14">
        <div className="wrap grid px-5 md:px-8 xl:px-14 grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-20">
          <nav aria-label="Help topics" className="min-w-0 lg:sticky lg:top-28 lg:self-start">
            <ul className="no-scrollbar flex gap-2 overflow-x-auto lg:grid lg:gap-0 lg:overflow-visible">
              {HELP.map((g) => (
                <li key={g.group} className="flex-none">
                  <a href={`#${g.group.toLowerCase().replace(/\W+/g, "-")}`} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-paper-100 px-5 text-base font-semibold text-ink transition-colors hover:bg-paper-line/70 lg:bg-transparent lg:px-0 lg:text-ink-soft lg:hover:bg-transparent lg:hover:text-crimson">
                    {g.group}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="grid gap-16">
            {HELP.map((g) => (
              <section key={g.group} id={g.group.toLowerCase().replace(/\W+/g, "-")} className="grid scroll-mt-32 gap-4">
                <h2 className="h-section text-ink">{g.group}</h2>
                <Faq items={g.items} />
              </section>
            ))}
            <section id="contact" className="grid justify-items-start gap-4 rounded-[32px] bg-sage-soft p-7 lg:p-10">
              <h2 className="h-section text-ink">Still stuck?</h2>
              <p className="max-w-[48ch] text-lg leading-normal text-ink-soft">
                Write to us about a booking, food, a delay or anything else. A real person answers.
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
                <Link href="/support/" className="inline-flex min-h-12 items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
                  Message the team
                </Link>
                <Link href="/enquire/" className="inline-flex min-h-12 items-center text-base font-semibold text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
                  Ask about a trip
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
