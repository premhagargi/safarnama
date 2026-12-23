import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { CardSpec } from "@/components/home/CardSpec";
import { Honesty } from "@/components/home/Honesty";
import { SectionHead, Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { pageMetadata } from "@/lib/seo";
import { INDEXABLE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "About One X Destiny — how our trips and cards work",
  description:
    "One X Destiny runs curated Tours and Vacations across India. How a trip works, who the Host is, why every trip ends with a numbered card, and the honesty rules the site runs on.",
  path: "/about/",
});

const STEPS = [
  { k: "Discover", v: "Find a trip from your city. Photos, highlights, the starting price, the next date and seats available are always public." },
  { k: "Unlock", v: "Save your name, phone and city once to see the full plan: timings, hotels, every date and exact price." },
  { k: "Book", v: "Choose a date and your city, add travellers and rooming. Seats are held for 15 minutes while you finish." },
  { k: "Pay", v: "Pay on this site. Your booking is confirmed only once payment is verified, and we send you the confirmation." },
  { k: "Travel", v: "Reminders and pickup details before you go. A named Host checks everyone in and runs the trip." },
  { k: "Collect", v: "On the last evening your Host hands you a numbered card. Its twin arrives on your phone." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "About", href: "/about/" }]}
        label="About One X Destiny"
        title={
          <>
            The trip is the product. <em className="font-normal italic text-crimson">The rest is service.</em>
          </>
        }
        intro="One X Destiny runs curated Tours and Vacations across India, from Delhi, Mumbai, Bengaluru, Hyderabad and Kolkata. The website has three jobs: reassure you before the trip, coordinate it while you’re on it, and give you something to remember it by."
      />

      {/* How a trip works */}
      <section className="surface-paper section" aria-labelledby="how-h">
        <div className="wrap grid gap-14">
          <SectionHead id="how-h" label="How a trip works" title={<>Six steps, <em className="font-normal italic">no surprises.</em></>} />
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.k} className="oxd-card flex">
                <div className="oxd-card__surface grid flex-1 content-start gap-3 border border-paper-line/45 bg-paper-50/40 p-5 sm:p-6">
                  <span className="font-[family-name:var(--font-mono)] text-[2rem] leading-none text-brass">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="t-heading-m">{s.k}</h3>
                  <p className="text-[0.9375rem] text-ink-muted">{s.v}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-[0.875rem] text-ink-muted">All departures are hosted in person, with fixed dates and confirmed reservations.</p>
        </div>
      </section>

      {/* The Host */}
      <section className="surface-paper bg-paper-100/50 section border-t border-paper-line" aria-labelledby="host-h">
        <div className="wrap grid gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="grid content-start gap-6">
            <Meridian lead end>The Host</Meridian>
            <h2 id="host-h" className="t-display-m text-ink">
              One named person, <em className="font-extralight italic text-crimson">from pickup to the last dinner.</em>
            </h2>
          </div>
          <div className="grid content-start gap-5 text-ink-soft">
            <p className="t-body-l">
              Every departure has a Host: someone who knows the place, checks everyone in, keeps time, solves problems and knows when to leave you alone.
            </p>
            <p>
              Their name and number arrive with your pickup reminder. On the last evening, they sign each card by hand and give it to you.
            </p>
            <ul className="grid gap-3 border-t border-paper-line pt-5 text-ink">
              {["Checks in every traveller", "Has every dietary need and emergency contact", "Runs the day — and the night", "Hands over your card in person"].map((x) => (
                <li key={x} className="flex items-center gap-3">
                  <Icon name="check" size={18} className="text-crimson" />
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
      <section className="surface-paper bg-paper-100/50 section border-t border-paper-line" aria-labelledby="club-h">
        <div className="wrap grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <Meridian lead end>Later</Meridian>
            <h2 id="club-h" className="t-display-m text-ink">
              The Club comes <em className="font-extralight italic text-crimson">after the trips.</em>
            </h2>
          </div>
          <div className="grid content-start gap-5 text-ink-soft">
            <p className="t-body-l">
              A members’ club with nobody in it is just a locked door. So we’re starting with trips. Your first booking gives you a member number; your first completed trip gives you a card.
            </p>
            <p>
              When enough people have travelled with us, the Club opens on top of that: a collection of your cards, early access to new trips, and curated Edits. Membership will stay earned, never sold.
            </p>
          </div>
        </div>
      </section>

      {/* Our standard */}
      <section id="our-standard" className="surface-paper section scroll-mt-24" aria-labelledby="standard-h">
        <div className="wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHead id="standard-h" label="Our standard" title={<>Built with care, <em className="font-normal italic">from the ground up.</em></>} />
          <div className="grid gap-6">
            <ul className="grid gap-4 border-t border-paper-line pt-6">
              {[
                ["Itineraries", "Curated routes, boutique stays, hand-picked regional dining and confirmed transit from your city."],
                ["Illustrations", "Custom engraved destination artwork created exclusively for One X Destiny."],
                ["Hosting", "One dedicated Host with you from assembly to the final dinner."],
                ["Destination Card", "A physical foiled and numbered card handed to you in person at the end of every trip."],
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
