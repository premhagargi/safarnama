import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { CardSpec } from "@/components/home/CardSpec";
import { Honesty } from "@/components/home/Honesty";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { getDestination } from "@/data/destinations";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About One X Destiny — how our trips and cards work",
  description:
    "One X Destiny runs curated Tours and Vacations across India. How a trip works, who the Host is, why every trip ends with a numbered card, and the honesty rules the site runs on.",
  path: "/about/",
});

const STEPS = [
  { k: "Choose", v: "Pick a trip from your city. The full plan, the price and the seats left on every date are on its page." },
  { k: "Book", v: "Choose your date and who’s coming. Your seats are held for 15 minutes while you finish." },
  { k: "Pay", v: "Pay on this site. The booking is confirmed once the payment is through, and we write to you at once." },
  { k: "Travel", v: "We send your pickup details before you go. Your host checks everyone in and runs the trip." },
  { k: "Bring something back", v: "On the last evening your host hands you a numbered card with the place, your name and your dates." },
];

const HOST = ["Checks in every traveller", "Knows every food need and emergency contact", "Runs the day, and the night", "Gives you your card in person"];

const STANDARD = [
  ["Plans", "Routes, stays and food chosen by hand, with travel from your city on tours."],
  ["Hosting", "One host with you from the first meeting to the last dinner."],
  ["Drawings", "Every drawing on this site is made for One X Destiny."],
  ["The card", "Printed, foiled, numbered, and handed to you at the end of every trip."],
];

const row = "grid gap-1 border-b border-paper-line/70 py-5 first:pt-0 last:border-b-0 sm:grid-cols-[13rem_1fr] sm:gap-6 lg:first:pt-2";
const split = "wrap grid gap-6 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 xl:px-14";

export default function AboutPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "About", href: "/about/" }]}
        title="The trip is the product. The rest is service."
        intro="One X Destiny runs hosted tours and slow vacations, in India and a few places beyond, from Delhi, Mumbai, Bengaluru, Hyderabad and Kolkata."
        art={getDestination("spiti")}
      />

      <section className="bg-paper-0 py-16 lg:py-28" aria-labelledby="how-h">
        <div className={split}>
          <h2 id="how-h" className="h-section text-ink">How a trip works</h2>
          <ol className="grid">
            {STEPS.map((s) => (
              <li key={s.k} className={row}>
                <h3 className="text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">{s.k}</h3>
                <p className="max-w-[52ch] text-[1.0625rem] leading-normal text-ink-soft">{s.v}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-paper-0" aria-labelledby="host-h">
        <div className="oxd-hill bg-sage-soft">
          <div className="wrap grid gap-8 px-5 py-20 md:px-8 lg:grid-cols-2 lg:gap-24 lg:py-32 xl:px-14">
            <div className="grid content-start gap-4">
              <h2 id="host-h" className="h-section text-ink">One person, from pickup to the last dinner</h2>
              <p className="max-w-[46ch] text-lg leading-normal text-ink-soft">
                Every tour has a host: someone who knows the place, keeps time, solves problems and knows when to leave you alone. Their name and number come with your pickup reminder.
              </p>
            </div>
            <ul className="grid content-center gap-4">
              {HOST.map((x) => (
                <li key={x} className="flex items-start gap-3.5 text-lg font-semibold leading-snug tracking-[-0.01em] text-ink">
                  <HouseIcon name="check" size={24} className="flex-none text-crimson" />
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

      <section className="bg-paper-0" aria-labelledby="club-h">
        <div className="oxd-hill bg-honey-soft">
          <div className="wrap grid gap-4 px-5 py-20 md:px-8 lg:grid-cols-2 lg:gap-24 lg:py-28 xl:px-14">
            <h2 id="club-h" className="h-section text-ink">The club comes after a trip</h2>
            <div className="grid content-start gap-5">
              <p className="max-w-[48ch] text-lg leading-normal text-ink-soft">
                Finish your first trip and you&rsquo;re a member: early dates, ₹5,000 off the next one and your own card. It&rsquo;s earned, never sold.
              </p>
              <Link href="/club/" className="inline-flex min-h-11 items-center justify-self-start text-base font-semibold text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
                About the club
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="our-standard" className="scroll-mt-24 bg-paper-0 py-16 lg:py-28" aria-labelledby="standard-h">
        <div className={split}>
          <h2 id="standard-h" className="h-section text-ink">What we take care over</h2>
          <div className="grid gap-8">
            <dl className="grid">
              {STANDARD.map(([k, v]) => (
                <div key={k} className={row}>
                  <dt className="text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">{k}</dt>
                  <dd className="max-w-[52ch] text-[1.0625rem] leading-normal text-ink-soft">{v}</dd>
                </div>
              ))}
            </dl>
            <Link href="/tours/" className="inline-flex min-h-12 items-center justify-self-start rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
              See the tours
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
