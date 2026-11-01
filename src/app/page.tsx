import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Card3D } from "@/components/card/Card3D";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { HeroSlides } from "@/components/home/HeroSlides";
import { StoryScroll, type Moment } from "@/components/home/StoryScroll";
import { JsonLd } from "@/components/seo/JsonLd";
import { MaskReveal, Parallax, Reveal, VelocityMarquee } from "@/components/scroll/primitives";
import { PinnedRail } from "@/components/scroll/PinnedRail";
import { TextScrub } from "@/components/scroll/TextScrub";
import { StoryCard } from "@/components/story/StoryCard";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { Meridian } from "@/components/ui/primitives";
import { DESTINATIONS, getDestination } from "@/data/destinations";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { getTrip, nextDeparture, priceFrom, tripPath } from "@/data/queries";
import { STORIES } from "@/data/stories";
import type { FaqItem } from "@/data/types";
import { dateRange, rupees, two, year } from "@/lib/format";
import { faqLd, pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: `${SITE.name} — Curated journeys across India`,
  description: SITE.description,
  path: "/",
  absoluteTitle: true,
});

/* Six moments, one per destination, each tied to a real item in that trip's itinerary. */
const MOMENTS: Moment[] = [
  {
    number: "011", slug: "spiti", place: "Spiti Valley", when: "Day 08 · 17:30",
    title: "Key, at evening prayer",
    line: "The valley's largest monastery during the day's last session, watched from the back of the hall as the light leaves the ridge.",
  },
  {
    number: "014", slug: "jaisalmer", place: "Jaisalmer", when: "Day 02 · 20:00",
    title: "Inside the fort, after dark",
    line: "Three nights in a haveli inside the walls means the fort, once the day-trippers have gone, is simply a town again. Walk it at ten at night.",
  },
  {
    number: "016", slug: "udaipur", place: "Udaipur", when: "Any morning · 06:30",
    title: "The early boat",
    line: "Pichola before the city is up: glass water, swept ghats, the palace in its first light. A private rowboat, whenever you want it. Most people book it twice.",
  },
  {
    number: "021", slug: "varanasi", place: "Varanasi", when: "Day 05 · 18:15",
    title: "The aarti, from the river",
    line: "The evening ceremony watched from a boat tied up in a row, so you see it properly and nobody pushes.",
  },
  {
    number: "024", slug: "kutch", place: "Rann of Kutch", when: "Day 02 · 17:30",
    title: "The salt at last light",
    line: "Out onto the white crust on foot as the sun goes. Nothing on it, no landmark, no sound. Bring sunglasses; the glare is extreme.",
  },
  {
    number: "029", slug: "meghalaya", place: "Meghalaya", when: "Days 03–05",
    title: "Falls, gorges, a bridge grown from roots",
    line: "Tiered falls into turquoise pools, then 3,500 steps down to the double-decker root bridge, and a night in the gorge.",
  },
];

const LEDGER = [
  ["Fixed dates", "Every departure has a date, a group size and a minimum. You see all three before you ask."],
  ["A Host, throughout", "One person from Assembly to the last dinner, on the ground and answerable to you."],
  ["Small groups", "Tours run with 10 to 20 travellers. Vacations are your own party, 2 to 6."],
  ["Honest pricing", "The price on the page is the price. No countdowns, no “only 2 left” unless it is true."],
];

const HOME_FAQ: FaqItem[] = [
  { q: "What is the difference between a Tour and a Vacation?", a: "A Tour is a guided group journey on a fixed itinerary, with transit from your city and a Host throughout. A Vacation is stay-led: you make your own way to a single base, the itinerary starts at check-in, and the pace is yours." },
  { q: "How fit do I need to be?", a: "Each trip page states its pace and the longest day on foot. Udaipur and Jaisalmer are easy. Varanasi is moderate. Spiti and Meghalaya are active, with real walking at altitude or on steps." },
  { q: "Can I travel solo?", a: "Yes, and many people do. On Tours you can choose “Pair me” to share a twin room with another solo traveller of the same gender, or pay the single supplement for a room of your own." },
  { q: "What is the Destination Card?", a: "Every destination in the collection has a number. At the last dinner your Host hands you a card printed with that number, your name and your dates. It is the one thing from the trip that is made to be kept." },
  { q: "How do I book?", a: "Open a trip, choose a date and the city you leave from, and reserve. Payment is online. If you would rather ask first, send an enquiry and someone will reply, usually within a day." },
];

function featured() {
  return ["spiti-high-desert-circuit", "varanasi-river-and-ritual", "udaipur-lake-house"].map(getTrip);
}

export default function HomePage() {
  const dests = DESTINATIONS;
  const captions = dests.map((d) => ({
    slug: d.slug,
    city: d.city,
    region: d.region,
    number: d.number,
    coordinates: d.coordinates,
    headline: d.headline,
  }));

  const sample = getTrip("spiti-high-desert-circuit");
  const sampleDest = getDestination(sample.destination);
  const nextDep = nextDeparture(sample);
  const card: CardData = {
    destination: sampleDest,
    tripName: "The High Desert",
    year: nextDep ? year(nextDep.departure.start) : "2027",
    traveller: "Your name",
    member: "OXD-000000",
    dates: nextDep ? `${dateRange(nextDep.departure.start, nextDep.departure.end)} ${year(nextDep.departure.start)}` : "—",
    from: "Delhi",
    serial: `${sampleDest.number} / 0001`,
  };

  return (
    <>
      {/* 1 ─ Cinematic opener ────────────────────────────────────── */}
      <HeroSlides captions={captions}>
        {dests.map((d, i) => (
          <Scene key={d.slug} destination={d} priority={i === 0} artDirected sizes="100vw" decorative className="absolute inset-0" />
        ))}
      </HeroSlides>

      {/* 2 ─ The idea, read by scrolling ─────────────────────────── */}
      <section className="surface-night border-b border-night-line">
        <div className="wrap section grid gap-12 lg:grid-cols-[0.34fr_1fr] lg:gap-20">
          <Meridian lead end className="h-fit max-w-[16rem] lg:mt-3">
            The idea
          </Meridian>
          <TextScrub
            className="font-[family-name:var(--font-display)] text-[clamp(1.75rem,4vw,3.25rem)] font-extralight leading-[1.15] tracking-[-0.015em]"
            text="Most trips are a list of things you see. Ours are a handful of hours that matter: the dawn on the ghats, the salt at last light, one night with no moon above Langza. We build the journey around them, and leave the rest of the day to you."
            emphasis={["hours", "matter", "dawn", "ghats", "salt", "light", "Langza"]}
          />
        </div>
      </section>

      {/* 3 ─ The collection: vertical scroll becomes horizontal travel ── */}
      <section className="surface-night" aria-labelledby="collection-h">
        <PinnedRail total={dests.length} className="relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden py-16 sm:py-20 lg:h-[100svh] lg:gap-8 lg:py-12">
          <div className="wrap flex flex-wrap items-end justify-between gap-6 pt-2">
            <div className="grid gap-3">
              <p className="t-meta text-champagne">The collection</p>
              <h2 id="collection-h" className="t-display-l max-w-3xl leading-[1.06]">
                Six places. <em className="font-extralight italic text-champagne">Numbered.</em>
              </h2>
            </div>
            <div className="hidden w-64 gap-3 lg:grid">
              <p className="t-meta flex justify-between text-ivory-muted">
                <span>
                  <span data-rail-count className="text-ivory">01</span> / {two(dests.length)}
                </span>
                <span>Scroll</span>
              </p>
              <span className="block h-px w-full bg-night-line">
                <span data-rail-bar className="block h-px origin-left bg-champagne" style={{ transform: "scaleX(0)" }} />
              </span>
            </div>
          </div>

          <div className="no-scrollbar max-lg:snap-x max-lg:snap-mandatory max-lg:overflow-x-auto">
            <ul data-rail-track className="flex gap-5 px-5 will-change-transform md:px-8 lg:gap-8 lg:px-14">
              {dests.map((d) => (
                <li key={d.slug} data-rail-panel className="rail-panel max-lg:snap-start">
                  <Link href={`/destinations/${d.slug}/`} className="group block">
                    <div className="photo-zoom frame relative aspect-[3/4] overflow-hidden">
                      <div data-rail-parallax data-speed="0.1" className="absolute inset-y-0 -inset-x-[18%]">
                        <Scene destination={d} orientation="portrait" sizes="(min-width:1024px) 30vw, 78vw" decorative className="absolute inset-0" />
                      </div>
                      <div className="scrim-bottom absolute inset-0" />
                      <span className="t-meta absolute left-5 top-5 z-10 text-ivory">
                        Destination <span className="text-[1.25rem] tracking-normal text-champagne">{d.number}</span>
                      </span>
                      <span className="absolute inset-x-5 bottom-5 z-10 flex items-end justify-between gap-4">
                        <span className="font-[family-name:var(--font-display)] text-[clamp(1.8rem,2.5vw,2.4rem)] font-extralight leading-none text-ivory">{d.city}</span>
                        <span className="grid h-11 w-11 flex-none place-items-center border border-ivory/40 text-ivory transition-colors duration-500 group-hover:border-champagne group-hover:bg-champagne group-hover:text-ink">
                          <Icon name="arrow" size={18} />
                        </span>
                      </span>
                    </div>
                    <p className="t-meta mt-4 text-ivory-muted">{d.region}</p>
                    <p className="mt-1.5 max-w-[34ch] text-[0.9375rem] leading-snug text-ivory/85">{d.headline}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </PinnedRail>
      </section>

      {/* 4 ─ A line that runs at the speed you scroll ────────────── */}
      <div className="surface-night overflow-hidden border-y border-night-line py-6 lg:py-9">
        <VelocityMarquee text="Fixed dates · Small groups · A Host on the ground · A numbered card ·" baseSpeed={0.5} />
      </div>

      {/* 5 ─ Signature journeys ──────────────────────────────────── */}
      <section className="surface-paper section" aria-labelledby="journeys-h">
        <div className="wrap grid gap-16 lg:gap-28">
          <Reveal className="grid gap-5">
            <p data-reveal-item className="t-meta text-brass">Signature journeys</p>
            <h2 data-reveal-item id="journeys-h" className="t-display-l max-w-4xl">
              Three ways in, <em className="font-normal italic">each one slow.</em>
            </h2>
          </Reveal>

          {featured().map((t, i) => {
            const d = getDestination(t.destination);
            const next = nextDeparture(t);
            const flip = i % 2 === 1;
            return (
              <article key={t.slug} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-16">
                <div className={`lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>
                  <MaskReveal className="frame relative aspect-[4/3] overflow-hidden">
                    <Scene destination={d} sizes="(min-width:1024px) 58vw, 100vw" decorative className="absolute inset-0" />
                  </MaskReveal>
                </div>
                <Reveal className={`grid content-center gap-5 lg:col-span-5 ${flip ? "lg:order-1" : ""}`}>
                  <p data-reveal-item className="t-meta text-brass">
                    {t.type === "tour" ? "Tour" : "Vacation"} · {two(t.days)} days · {d.city}
                  </p>
                  <h3 data-reveal-item className="t-display-m">{t.name}</h3>
                  <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-muted">{t.why[0]}</p>
                  <dl data-reveal-item className="grid grid-cols-2 gap-6 border-t border-paper-line pt-5">
                    <div>
                      <dt className="t-meta text-ink-muted">Next date</dt>
                      <dd className="tnum mt-1 font-semibold">{next ? dateRange(next.departure.start, next.departure.end) : "To be announced"}</dd>
                    </div>
                    <div>
                      <dt className="t-meta text-ink-muted">From, per person</dt>
                      <dd className="tnum mt-1 font-semibold">{rupees(priceFrom(t))}</dd>
                    </div>
                  </dl>
                  <div data-reveal-item>
                    <Link href={tripPath(t)} className="link-arrow">
                      See the journey <Icon name="arrow" size={16} />
                    </Link>
                  </div>
                </Reveal>
              </article>
            );
          })}

          <div className="flex flex-wrap gap-4 border-t border-paper-line pt-10">
            <Link href="/tours/" className="btn btn-primary-paper">All Tours</Link>
            <Link href="/vacations/" className="btn btn-ghost-paper">All Vacations</Link>
          </div>
        </div>
      </section>

      {/* 6 ─ Six hours that matter: pinned photograph, scroll-driven cuts ─ */}
      <StoryScroll moments={MOMENTS}>
        {MOMENTS.map((m) => (
          <Scene key={m.slug} destination={getDestination(m.slug)} orientation="portrait" sizes="(min-width:1024px) 460px, 100vw" decorative className="absolute inset-0" />
        ))}
      </StoryScroll>

      {/* 7 ─ The card you keep ───────────────────────────────────── */}
      <section className="surface-paper section overflow-hidden" aria-labelledby="card-h">
        <div className="wrap grid items-center gap-14 lg:grid-cols-[1fr_minmax(0,380px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-brass">The card you keep</p>
            <h2 data-reveal-item id="card-h" className="t-display-l">
              Every place has a number. <em className="font-extralight italic">Yours goes home with you.</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-muted">
              At the last dinner your Host hands you a card printed with the destination&rsquo;s number, your name and your dates. The same card arrives on your phone that night. Tilt it. Turn it over.
            </p>
            <div data-reveal-item>
              <Link href="/about/#the-card" className="link-arrow">
                How the card works <Icon name="arrow" size={16} />
              </Link>
            </div>
          </Reveal>
          <div className="mx-auto w-full max-w-[340px] lg:max-w-none">
            <Card3D
              label={`The Destination ${sampleDest.number} card, ${sampleDest.city}`}
              front={<CardFront data={card} idSuffix="home" />}
              back={<CardBack data={card} />}
            />
          </div>
        </div>
      </section>

      {/* 8 ─ Why travel with us ──────────────────────────────────── */}
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="why-h">
        <div className="wrap grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">Why ONEX</p>
            <h2 data-reveal-item id="why-h" className="t-display-m">
              Four promises, <em className="font-normal italic">kept plainly.</em>
            </h2>
          </Reveal>
          <Reveal as="ol" stagger={0.1} className="grid border-t border-ink/80">
            {LEDGER.map(([k, v], i) => (
              <li key={k} data-reveal-item className="grid gap-2 border-b border-paper-line py-6 sm:grid-cols-[56px_220px_1fr] sm:items-baseline sm:gap-6">
                <span className="t-meta text-brass">{two(i + 1)}</span>
                <span className="t-heading-m">{k}</span>
                <span className="text-ink-muted">{v}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* 9 ─ Stories ─────────────────────────────────────────────── */}
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="stories-h">
        <div className="wrap grid gap-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="grid gap-5">
              <p data-reveal-item className="t-meta text-brass">Stories</p>
              <h2 data-reveal-item id="stories-h" className="t-display-m">
                Read before <em className="font-normal italic">you go.</em>
              </h2>
            </Reveal>
            <Link href="/stories/" className="link-arrow">
              All stories <Icon name="arrow" size={16} />
            </Link>
          </div>
          <div className="grid gap-12 md:grid-cols-3">
            {STORIES.map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        </div>
      </section>

      {/* 10 ─ Questions ──────────────────────────────────────────── */}
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="faq-h">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">Before you ask</p>
            <h2 data-reveal-item id="faq-h" className="t-display-m">
              The practical <em className="font-normal italic">questions.</em>
            </h2>
            <p data-reveal-item className="text-ink-muted">
              More on <Link href="/help/" className="text-ink underline underline-offset-4">Help</Link> and the{" "}
              <Link href="/policies/cancellation/" className="text-ink underline underline-offset-4">cancellation policy</Link>.
            </p>
          </Reveal>
          <Faq items={HOME_FAQ} />
        </div>
      </section>

      {/* 11 ─ Enquiry ────────────────────────────────────────────── */}
      <section id="enquire" className="surface-night relative isolate overflow-hidden" aria-labelledby="enquire-h">
        <Parallax speed={0.35} className="absolute -inset-y-[12%] inset-x-0 -z-10">
          <Scene destination={getDestination("meghalaya")} artDirected sizes="100vw" decorative className="absolute inset-0" />
        </Parallax>
        <div className="scrim-left absolute inset-0 -z-10" />
        <div className="absolute inset-0 -z-10 bg-night-900/45" />
        <div className="wrap section grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">Plan a trip</p>
            <h2 data-reveal-item id="enquire-h" className="t-display-l">
              Tell us where you would <em className="font-normal italic text-champagne">like to be.</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/85">
              Not sure which of the six? Say what you like and when you are free. A person, not a form, will write back.
            </p>
          </Reveal>
          <div className="border border-night-line bg-night-900/85 p-6 backdrop-blur-sm sm:p-8">
            <EnquiryForm tone="night" id="home-enquiry" trips={enquiryTrips()} places={enquiryPlaces()} />
          </div>
        </div>
      </section>

      <JsonLd data={faqLd(HOME_FAQ)} />
    </>
  );
}
