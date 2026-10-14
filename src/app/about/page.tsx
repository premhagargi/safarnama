import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { CardSpec } from "@/components/home/CardSpec";
import { Honesty } from "@/components/home/Honesty";
import { SectionHead, Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { pageMetadata } from "@/lib/seo";
import { INDEXABLE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "About ONEX — how our trips and cards work",
  description:
    "ONEX DESTINY runs premium Tours and Vacations from Karnataka. How a trip works, who the Host is, why every trip ends with a numbered card, and the honesty rules the site runs on.",
  path: "/about/",
});

const STEPS = [
  { k: "Discover", v: "Find a trip from your city. Photos, highlights, the starting price, the next date and seats available are always public." },
  { k: "Unlock", v: "Save your name, phone and city once to see the full plan: timings, hotels, every date and exact price." },
  { k: "Book", v: "Choose a date and your city, add travellers and rooming. Seats are held for 15 minutes while you finish." },
  { k: "Pay", v: "Pay on this site. Confirmed only once payment is verified, with a WhatsApp confirmation within a minute." },
  { k: "Travel", v: "Reminders and pickup details before you go. A named Host checks everyone in and runs the trip." },
  { k: "Collect", v: "On the last evening your Host hands you a numbered card. Its twin arrives on your phone." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "About", href: "/about/" }]}
        label="About ONEX DESTINY"
        title={
          <>
            The trip is the product. <em className="font-normal italic text-champagne">The rest is service.</em>
          </>
        }
        intro="ONEX DESTINY runs premium Tours and Vacations that leave from Bengaluru and across Karnataka. The website has three jobs: reassure you before the trip, coordinate it while you’re on it, and give you something to remember it by."
      />

      {/* How a trip works */}
      <section className="surface-paper section" aria-labelledby="how-h">
        <div className="wrap grid gap-14">
          <SectionHead id="how-h" label="How a trip works" title={<>Six steps, <em className="font-normal italic">no surprises.</em></>} />
          <ol className="grid gap-px border border-paper-line bg-paper-line sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.k} className="grid content-start gap-3 bg-paper-0 p-6 lg:p-8">
                <span className="font-[family-name:var(--font-mono)] text-[2rem] leading-none text-brass">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="t-heading-m">{s.k}</h3>
                <p className="text-[0.9375rem] text-ink-muted">{s.v}</p>
              </li>
            ))}
          </ol>
          <p className="text-[0.875rem] text-ink-muted">Steps 02–04 switch on at launch; this preview shows how they will look.</p>
        </div>
      </section>

      {/* The Host */}
      <section className="surface-night section" aria-labelledby="host-h">
        <div className="wrap grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="grid content-start gap-6">
            <Meridian lead end>The Host</Meridian>
            <h2 id="host-h" className="t-display-m">
              One named person, <em className="font-normal italic text-champagne">from pickup to the last dinner.</em>
            </h2>
          </div>
          <div className="grid content-start gap-5 text-ivory-muted">
            <p className="t-body-l">
              Every departure has a Host: someone who knows the place, checks everyone in, keeps time, solves problems and knows when to leave you alone.
            </p>
            <p>
              Their name and number arrive with your pickup reminder. On the last evening, they sign each card by hand and give it to you.
            </p>
            <ul className="grid gap-3 border-t border-night-line pt-5 text-ivory">
              {["Checks in every traveller", "Has every dietary need and emergency contact", "Runs the day — and the night", "Hands over your card in person"].map((x) => (
                <li key={x} className="flex items-center gap-3">
                  <Icon name="check" size={18} className="text-champagne" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div id="the-card" className="scroll-mt-24">
        <CardSpec withLink={false} idSuffix="about" />
      </div>

      <Honesty />

      {/* The Club, later */}
      <section className="surface-night section" aria-labelledby="club-h">
        <div className="wrap grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <Meridian lead end>Later</Meridian>
            <h2 id="club-h" className="t-display-m">
              The Club comes <em className="font-normal italic text-champagne">after the trips.</em>
            </h2>
          </div>
          <div className="grid content-start gap-5 text-ivory-muted">
            <p className="t-body-l">
              A members’ club with nobody in it is just a locked door. So we’re starting with trips. Your first booking gives you a member number; your first completed trip gives you a card.
            </p>
            <p>
              When enough people have travelled with us, the Club opens on top of that: a collection of your cards, early access to new trips, and curated Edits. Membership will stay earned, never sold.
            </p>
          </div>
        </div>
      </section>

      {/* This preview */}
      <section id="this-preview" className="surface-paper section scroll-mt-24" aria-labelledby="preview-h">
        <div className="wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHead id="preview-h" label="About this preview" title={<>What’s real here, <em className="font-normal italic">and what isn’t yet.</em></>} />
          <div className="grid gap-6">
            <ul className="grid gap-4 border-t border-paper-line pt-6">
              {[
                ["Placeholder", "Trips, itineraries, stays, dates, prices and seat counts are examples, marked PLACEHOLDER. The real list replaces them before launch."],
                ["Illustrations", "Destination artwork is drawn for ONEX. Stays, meals and Experiences will use real photography of the actual places."],
                ["Not yet live", "Saving details, booking, payment, Scout and partner sign-up, and accounts switch on at launch. Forms here don’t send or save anything."],
                ["Search", INDEXABLE ? "This build is visible to search engines." : "This preview is hidden from search engines until the real trips are in."],
              ].map(([k, v]) => (
                <li key={k} className="grid gap-1 border-b border-paper-line pb-4 sm:grid-cols-[140px_1fr] sm:gap-6">
                  <span className="t-label text-brass">{k}</span>
                  <span className="text-ink-muted">{v}</span>
                </li>
              ))}
            </ul>
            <Link href="/tours/" className="link-arrow self-start">
              See the Tours <Icon name="arrow" size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
