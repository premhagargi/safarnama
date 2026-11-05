import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Card3D } from "@/components/card/Card3D";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { HomeHero } from "@/components/home/HomeHero";
import { LiveDepartures, type DepartureRow } from "@/components/home/LiveDepartures";
import { SocietyIndex, type Door } from "@/components/home/SocietyIndex";
import { StoryScroll, type Moment } from "@/components/home/StoryScroll";
import { Photo } from "@/components/media/Photo";
import { JsonLd } from "@/components/seo/JsonLd";
import { MaskReveal, Reveal, VelocityMarquee } from "@/components/scroll/primitives";
import { PinnedRail } from "@/components/scroll/PinnedRail";
import { TextScrub } from "@/components/scroll/TextScrub";
import { StoryCard } from "@/components/story/StoryCard";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { Meridian } from "@/components/ui/primitives";
import { DESTINATIONS, getDestination } from "@/data/destinations";
import { GATHERINGS } from "@/data/gatherings";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { originName } from "@/data/origins";
import { allTrips, getTrip, isOwnWay, nextDeparture, tripPath } from "@/data/queries";
import { STORIES } from "@/data/stories";
import type { FaqItem } from "@/data/types";
import { dateRange, rupees, two, year } from "@/lib/format";
import { faqLd, pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: `${SITE.name} — A members' travel club`,
  description:
    "ONE-X-DESTINY is a members' travel club: hosted small-group tours and stay-led vacations across India, events in your own city, and member perks that start with your first trip. Fixed dates, small groups, a host on the ground.",
  path: "/",
  absoluteTitle: true,
});

/* ── What we do: the four things, in plain words ──────────────────── */
const DOORS: Door[] = [
  {
    number: "01",
    title: "Tours",
    href: "/tours/",
    line: "Hosted group trips on fixed dates. Small groups, one host the whole way.",
    meta: "Fixed dates · 10–20 people",
    image: "/media/home/peaks-above-cloud",
    cta: "See tours",
  },
  {
    number: "02",
    title: "Vacations",
    href: "/vacations/",
    line: "Stay in one great place at your own pace, with just your group.",
    meta: "Your group · 5–8 nights",
    image: "/media/home/terrace-daybeds",
    cta: "See vacations",
  },
  {
    number: "03",
    title: "Events",
    href: "/events/",
    line: "Dinners and meetups in your city, between trips.",
    meta: "Delhi · Mumbai · Bengaluru",
    image: "/media/home/the-toast",
    cta: "See events",
  },
  {
    number: "04",
    title: "The Club",
    href: "/club/",
    line: "Perks that start with your first trip — credit, early dates, a members' card.",
    meta: "From your first trip",
    image: "/media/home/the-pour",
    cta: "About the club",
  },
];

/* Six moments, one per destination, each tied to a real item in that trip's itinerary. */
const MOMENTS: Moment[] = [
  { number: "011", slug: "spiti", place: "Spiti Valley", when: "Day 08 · 17:30", title: "Key, at evening prayer", line: "The valley's largest monastery during the day's last session, watched from the back of the hall as the light leaves the ridge." },
  { number: "014", slug: "jaisalmer", place: "Jaisalmer", when: "Day 02 · 20:00", title: "Inside the fort, after dark", line: "Three nights in a haveli inside the walls means the fort, once the day-trippers have gone, is simply a town again. Walk it at ten at night." },
  { number: "016", slug: "udaipur", place: "Udaipur", when: "Any morning · 06:30", title: "The early boat", line: "Pichola before the city is up: glass water, swept ghats, the palace in its first light. A private rowboat, whenever you want it." },
  { number: "021", slug: "varanasi", place: "Varanasi", when: "Day 05 · 18:15", title: "The aarti, from the river", line: "The evening ceremony watched from a boat tied up in a row, so you see it properly and nobody pushes." },
  { number: "024", slug: "kutch", place: "Rann of Kutch", when: "Day 02 · 17:30", title: "The salt at last light", line: "Out onto the white crust on foot as the sun goes. Nothing on it, no landmark, no sound." },
  { number: "029", slug: "meghalaya", place: "Meghalaya", when: "Days 03–05", title: "Falls, gorges, a root bridge", line: "Tiered falls into turquoise pools, then the steps down to the double-decker root bridge, and a night in the gorge." },
];

/* How joining works — plain, three steps. */
const WAY_IN = [
  { step: "I", title: "Start", line: "Request an invite, or come to an event. You begin with a ₹5,000 travel credit." },
  { step: "II", title: "Travel once", line: "Finish one trip and you're a member — early dates, ₹5,000 credit per trip, a members' card." },
  { step: "III", title: "Come back", line: "After three trips: first pick of new dates and a direct line to your trip planner." },
];

const PROMISES = [
  ["Fixed dates", "Every trip has a date, a group size and a minimum — all shown up front."],
  ["A host throughout", "One person with you from the first day to the last."],
  ["Small groups", "Tours run with 10 to 20 people. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
];

const HOME_FAQ: FaqItem[] = [
  { q: "Do you still do normal tours and vacations?", a: "Yes. Tours are hosted group trips on fixed dates. Vacations are stays you make your own way to, at your own pace. The club is simply the perks you get for travelling with us — you don't have to be a member to book." },
  { q: "What's the difference between a tour and a vacation?", a: "A tour is a hosted group trip on a set route, with travel from your city and a host throughout. A vacation is stay-led: you reach one base yourself and set your own pace." },
  { q: "How do I become a member?", a: "Finish any one tour or vacation and you're a member automatically, tied to the phone number you booked with. Before that, you can request an invite or come to an event." },
  { q: "What are events?", a: "Dinners and meetups we host in cities between trips. Anyone can ask for a seat on the Events page, and we confirm personally." },
  { q: "Can I travel solo?", a: "Yes, and many people do. On tours you can share a twin room with another solo traveller of the same gender, or pay a single supplement for a room of your own." },
  { q: "How fit do I need to be?", a: "Each trip lists its pace and the longest day on foot. Udaipur and Jaisalmer are easy. Varanasi is moderate. Spiti and Meghalaya involve real walking at altitude or on steps." },
];

/** Next departure per trip, soonest first — the static base for the live ledger. */
function seasonRows(limit = 6): DepartureRow[] {
  const today = new Date().toISOString().slice(0, 10);
  const rows: (DepartureRow & { sort: string })[] = [];
  for (const t of allTrips()) {
    const dep = [...t.departures]
      .sort((a, b) => a.start.localeCompare(b.start))
      .find((d) => d.start >= today && d.origins.some((o) => o.status === "open" || o.status === "confirmed"));
    if (!dep) continue;
    const d = getDestination(t.destination);
    const open = dep.origins.filter((o) => o.status === "open" || o.status === "confirmed");
    rows.push({
      key: `${t.slug}-${dep.id}`,
      sort: dep.start,
      tripName: t.name,
      href: tripPath(t),
      kind: t.type === "tour" ? "Tour" : "Vacation",
      destNumber: d.number,
      destCity: d.city,
      dates: `${dateRange(dep.start, dep.end)} ${year(dep.start)}`,
      cities: isOwnWay(t) ? "Make your own way" : `From ${open.map((o) => originName(o.city)).join(", ")}`,
      price: rupees(Math.min(...open.map((o) => o.pricePerPerson))),
      seats: open.reduce((n, o) => n + o.seatsAvailable, 0),
      slugs: dep.origins.map((o) => `${t.slug}--${dep.id}--${o.city}`),
      provisional: t.provisional,
    });
  }
  return rows
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .slice(0, limit)
    .map(({ sort: _sort, ...r }) => r);
}

export default function HomePage() {
  const dests = DESTINATIONS;
  const season = seasonRows();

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
      {/* 01 ─ Hero ───────────────────────────────────────────────────── */}
      <HomeHero />

      {/* 02 ─ One short line about who we are ────────────────────────── */}
      <section className="surface-night border-b border-night-line">
        <div className="wrap section grid gap-10 lg:grid-cols-[0.34fr_1fr] lg:gap-20">
          <Meridian lead end className="h-fit max-w-[16rem] lg:mt-3">
            Who we are
          </Meridian>
          <TextScrub
            className="font-[family-name:var(--font-display)] text-[clamp(1.75rem,4vw,3.25rem)] font-extralight leading-[1.15] tracking-[-0.015em]"
            text="A travel club for people who travel slowly and come back. We plan every trip ourselves, keep the groups small, and give you a card at the end."
            emphasis={["club", "slowly", "small", "card"]}
          />
        </div>
      </section>

      {/* 03 ─ What we do ─────────────────────────────────────────────── */}
      <section id="society" className="surface-night section scroll-mt-16" aria-labelledby="society-h">
        <div className="wrap grid gap-12 lg:gap-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="grid max-w-3xl gap-5">
              <p data-reveal-item className="t-meta text-champagne">What we do</p>
              <h2 data-reveal-item id="society-h" className="t-display-l">
                Four ways to <em className="italic text-champagne">travel with us.</em>
              </h2>
            </Reveal>
            <p className="measure max-w-[32ch] text-[0.975rem] text-ivory-muted">
              Join a tour, book a vacation, or come to an event. The club follows.
            </p>
          </div>
          <SocietyIndex doors={DOORS} />
        </div>
      </section>

      {/* 04 ─ A line that runs at the speed you scroll ───────────────── */}
      <div className="surface-night overflow-hidden border-y border-night-line py-6 lg:py-9">
        <VelocityMarquee text="Tours · Vacations · Events · The Club · Batch Nº 001 ·" baseSpeed={0.5} />
      </div>

      {/* 05 ─ Destinations: vertical scroll becomes horizontal travel ── */}
      <section className="surface-night" aria-labelledby="collection-h">
        <PinnedRail total={dests.length} className="relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden py-16 sm:py-20 lg:h-[100svh] lg:gap-8 lg:py-12">
          <div className="wrap flex flex-wrap items-end justify-between gap-6 pt-2">
            <div className="grid gap-3">
              <p className="t-meta text-champagne">Destinations</p>
              <h2 id="collection-h" className="t-display-l max-w-3xl leading-[1.06]">
                {two(dests.length)} places. <em className="font-extralight italic text-champagne">Each one numbered.</em>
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
                        Nº <span className="text-[1.25rem] tracking-normal text-champagne">{d.number}</span>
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

      {/* 06 ─ This season: live departures ──────────────────────────── */}
      {season.length > 0 && (
        <section className="surface-night section border-t border-night-line" aria-labelledby="season-h">
          <div className="wrap grid gap-12 lg:grid-cols-[0.75fr_1.6fr] lg:gap-20">
            <Reveal className="grid content-start gap-5 lg:sticky lg:top-28 lg:self-start">
              <p data-reveal-item className="t-meta text-champagne">This season</p>
              <h2 data-reveal-item id="season-h" className="t-display-m">
                Upcoming trips, <em className="italic text-champagne">and seats left.</em>
              </h2>
              <p data-reveal-item className="text-[0.975rem] leading-relaxed text-ivory-muted">
                Fixed dates, small groups. Seat counts are live from the booking system.
              </p>
              <div data-reveal-item className="flex flex-wrap gap-3 pt-2">
                <Link href="/tours/" className="btn btn-ghost-night">All tours</Link>
                <Link href="/vacations/" className="btn btn-ghost-night">All vacations</Link>
              </div>
            </Reveal>
            <LiveDepartures rows={season} />
          </div>
        </section>
      )}

      {/* 07 ─ Six moments on the road ───────────────────────────────── */}
      <StoryScroll moments={MOMENTS}>
        {MOMENTS.map((m) => (
          <Scene key={m.slug} destination={getDestination(m.slug)} orientation="portrait" sizes="(min-width:1024px) 460px, 100vw" decorative className="absolute inset-0" />
        ))}
      </StoryScroll>

      {/* 08 ─ Events ────────────────────────────────────────────────── */}
      <section className="surface-night relative isolate overflow-hidden" aria-labelledby="gather-h">
        <div className="grid lg:min-h-[88svh] lg:grid-cols-2">
          <div className="relative min-h-[58svh] lg:min-h-0">
            <MaskReveal className="absolute inset-0 overflow-hidden">
              <Photo src="/media/home/campfire-circle" sizes="(min-width:1024px) 50vw, 100vw" position="55% 60%" />
            </MaskReveal>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-night-900 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-night-900/30" />
            <p className="t-meta absolute bottom-6 left-5 text-ivory/80 md:left-8">A fire on every tour</p>
          </div>
          <div className="wrap grid content-center gap-10 py-16 lg:px-16 lg:py-24 xl:px-20">
            <Reveal className="grid gap-5">
              <p data-reveal-item className="t-meta text-champagne">Events</p>
              <h2 data-reveal-item id="gather-h" className="t-display-l">
                Between trips, <em className="italic text-champagne">we keep a table.</em>
              </h2>
              <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/80">
                Dinners and meetups in your own city — a good way to meet us before you travel.
              </p>
            </Reveal>
            <Reveal as="ul" stagger={0.1} className="grid border-t border-night-line">
              {GATHERINGS.slice(0, 3).map((g) => (
                <li key={g.slug} data-reveal-item className="border-b border-night-line">
                  <Link href={`/events/#rsvp-${g.slug}`} className="group grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-4 py-5">
                    <span className="t-meta text-champagne">{g.number}</span>
                    <span className="grid gap-1">
                      <span className="font-[family-name:var(--font-display)] text-[1.5rem] font-extralight leading-none text-ivory">{g.title}</span>
                      <span className="text-[0.9rem] text-ivory-muted">{g.line}</span>
                    </span>
                    <Icon name="arrow" size={16} className="text-champagne transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </Reveal>
            <div>
              <Link href="/events/" className="btn btn-primary-night">Request a seat</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 09 ─ How joining works ─────────────────────────────────────── */}
      <section className="surface-night section relative isolate overflow-hidden border-t border-night-line" aria-labelledby="way-h">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Photo src="/media/home/the-pour" className="opacity-[0.12]" position="70% center" />
          <div className="absolute inset-0 bg-gradient-to-b from-night-900 via-night-900/80 to-night-900" />
        </div>
        <div className="wrap grid gap-14">
          <Reveal className="grid max-w-3xl gap-5">
            <p data-reveal-item className="t-meta text-champagne">Joining</p>
            <h2 data-reveal-item id="way-h" className="t-display-l">
              The club is <em className="italic text-champagne">earned, not bought.</em>
            </h2>
          </Reveal>
          <Reveal as="ol" stagger={0.12} className="grid gap-px bg-night-line md:grid-cols-3">
            {WAY_IN.map((w) => (
              <li key={w.step} data-reveal-item className="grid content-start gap-5 bg-night-900 p-7 lg:p-10">
                <span className="font-[family-name:var(--font-display)] text-[3.5rem] font-extralight italic leading-none text-champagne/80">{w.step}</span>
                <span className="t-heading-l text-ivory">{w.title}</span>
                <p className="text-[0.975rem] leading-relaxed text-ivory-muted">{w.line}</p>
              </li>
            ))}
          </Reveal>
          <div className="flex flex-wrap gap-3">
            <Link href="/club/#join" className="btn btn-primary-night">Join the club</Link>
            <Link href="/members/" className="btn btn-ghost-night">Already travelled? Sign in</Link>
          </div>
        </div>
      </section>

      {/* 10 ─ The card ──────────────────────────────────────────────── */}
      <section className="surface-night section relative isolate overflow-hidden border-t border-night-line" aria-labelledby="card-h">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Photo src="/media/home/the-table" className="opacity-[0.18]" />
          <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/92 to-night-900/70" />
        </div>
        <div className="wrap grid items-center gap-14 lg:grid-cols-[1fr_minmax(0,380px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">At the end</p>
            <h2 data-reveal-item id="card-h" className="t-display-l">
              A card with <em className="italic text-champagne">your name on it.</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/80">
              Every destination has a number. On the last night, your host gives you a card with that number, your name
              and your dates — yours to keep.
            </p>
            <div data-reveal-item>
              <Link href="/about/#the-card" className="link-arrow text-champagne">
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

      {/* 11 ─ What you can count on ──────────────────────────────────── */}
      <section className="surface-paper section" aria-labelledby="why-h">
        <div className="wrap grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">What you get</p>
            <h2 data-reveal-item id="why-h" className="t-display-m">
              What you can <em className="font-normal italic">count on.</em>
            </h2>
          </Reveal>
          <Reveal as="ol" stagger={0.1} className="grid border-t border-ink/80">
            {PROMISES.map(([k, v], i) => (
              <li key={k} data-reveal-item className="grid gap-2 border-b border-paper-line py-6 sm:grid-cols-[56px_220px_1fr] sm:items-baseline sm:gap-6">
                <span className="t-meta text-brass">{two(i + 1)}</span>
                <span className="t-heading-m">{k}</span>
                <span className="text-ink-muted">{v}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* 12 ─ Stories ───────────────────────────────────────────────── */}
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
            {STORIES.slice(0, 3).map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        </div>
      </section>

      {/* 13 ─ Questions ─────────────────────────────────────────────── */}
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="faq-h">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">Before you ask</p>
            <h2 data-reveal-item id="faq-h" className="t-display-m">
              Common <em className="font-normal italic">questions.</em>
            </h2>
            <p data-reveal-item className="text-ink-muted">
              More on <Link href="/help/" className="text-ink underline underline-offset-4">Help</Link> and the{" "}
              <Link href="/policies/cancellation/" className="text-ink underline underline-offset-4">cancellation policy</Link>.
            </p>
          </Reveal>
          <Faq items={HOME_FAQ} />
        </div>
      </section>

      {/* 14 ─ Ask us ────────────────────────────────────────────────── */}
      <section id="enquire" className="surface-night relative isolate overflow-hidden" aria-labelledby="enquire-h">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Photo src="/media/home/first-light-friends" position="center 60%" />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/90 via-night-900/65 to-night-900/40" />
        <div className="wrap section grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">Ask us</p>
            <h2 data-reveal-item id="enquire-h" className="t-display-l">
              Not sure <em className="italic text-champagne">where to go?</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/85">
              Tell us what you like and when you&rsquo;re free. A real person replies, usually within a day.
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
