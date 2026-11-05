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
  title: `${SITE.name} — A private travel society`,
  description:
    "ONE-X-DESTINY is a private travel society: hosted Expeditions and stay-led Escapes across India and beyond, members' Gatherings in your own city, and a Club membership earned on the road. Small groups, fixed dates, a Host on the ground.",
  path: "/",
  absoluteTitle: true,
});

/* ── The four doors: products, presented as one house ─────────────── */
const DOORS: Door[] = [
  {
    number: "01",
    title: "Expeditions",
    href: "/tours/",
    line: "Hosted journeys on fixed dates. Ten to twenty of us, one Host from the first morning to the last dinner, the route already walked.",
    meta: "Fixed dates · 10–20 · Hosted",
    image: "/media/home/peaks-above-cloud",
    cta: "See Expeditions",
  },
  {
    number: "02",
    title: "Escapes",
    href: "/vacations/",
    line: "Stay-led retreats for your own party. One remarkable base, a few arranged mornings, long empty afternoons.",
    meta: "Your party · 5–8 nights · Stay-led",
    image: "/media/home/terrace-daybeds",
    cta: "See Escapes",
  },
  {
    number: "03",
    title: "Gatherings",
    href: "/gatherings/",
    line: "Suppers, salons and pre-departure evenings in your own city. Where the society meets when it isn't travelling.",
    meta: "Delhi · Mumbai · Bengaluru · Hyderabad",
    image: "/media/home/the-toast",
    cta: "See Gatherings",
  },
  {
    number: "04",
    title: "The Club",
    href: "/club/",
    line: "Membership that can't be bought. It opens with your first completed journey: credit, early dates, a brass tag, a direct line.",
    meta: "Earned on the road",
    image: "/media/home/the-pour",
    cta: "About the Club",
  },
];

/* Six moments, one per destination, each tied to a real item in that trip's itinerary. */
const MOMENTS: Moment[] = [
  { number: "011", slug: "spiti", place: "Spiti Valley", when: "Day 08 · 17:30", title: "Key, at evening prayer", line: "The valley's largest monastery during the day's last session, watched from the back of the hall as the light leaves the ridge." },
  { number: "014", slug: "jaisalmer", place: "Jaisalmer", when: "Day 02 · 20:00", title: "Inside the fort, after dark", line: "Three nights in a haveli inside the walls means the fort, once the day-trippers have gone, is simply a town again. Walk it at ten at night." },
  { number: "016", slug: "udaipur", place: "Udaipur", when: "Any morning · 06:30", title: "The early boat", line: "Pichola before the city is up: glass water, swept ghats, the palace in its first light. A private rowboat, whenever you want it. Most people book it twice." },
  { number: "021", slug: "varanasi", place: "Varanasi", when: "Day 05 · 18:15", title: "The aarti, from the river", line: "The evening ceremony watched from a boat tied up in a row, so you see it properly and nobody pushes." },
  { number: "024", slug: "kutch", place: "Rann of Kutch", when: "Day 02 · 17:30", title: "The salt at last light", line: "Out onto the white crust on foot as the sun goes. Nothing on it, no landmark, no sound. Bring sunglasses; the glare is extreme." },
  { number: "029", slug: "meghalaya", place: "Meghalaya", when: "Days 03–05", title: "Falls, gorges, a bridge grown from roots", line: "Tiered falls into turquoise pools, then 3,500 steps down to the double-decker root bridge, and a night in the gorge." },
];

/* The way in — mirrors the tiers on /club and the logic of /api/club/status. */
const WAY_IN = [
  {
    step: "I",
    title: "Be introduced",
    tier: "Founding Explorer",
    line: "Request an invitation, or come to a Gathering as someone's guest. Batch Nº 001 opens with a ₹5,000 welcome credit.",
  },
  {
    step: "II",
    title: "Travel once",
    tier: "Member",
    line: "Complete one Expedition or Escape and you are in — automatically. Seven-day early dates, ₹5,000 credit per journey, a brass tag.",
  },
  {
    step: "III",
    title: "Return",
    tier: "Founding Patron",
    line: "Three journeys in, the society is partly yours: first call on new routes, a named designer, a seat at The Return.",
  },
];

const PROMISES = [
  ["Fixed dates", "Every departure has a date, a group size and a minimum. You see all three before you ask."],
  ["A Host, throughout", "One person from Assembly to the last dinner, on the ground and answerable to you."],
  ["Small rooms", "Expeditions run with 10 to 20 travellers, Escapes with your own party, Gatherings at a single table."],
  ["Honest pricing", "The price on the page is the price. No countdowns, no “only 2 left” unless it is true."],
];

const HOME_FAQ: FaqItem[] = [
  { q: "Is ONEX a club or a travel company?", a: "Both, in that order. We design and host every journey ourselves, but the point is the society around them: members who travel together, meet at Gatherings in their own cities, and return. You don't need to be a member to travel — membership comes from travelling." },
  { q: "What is the difference between an Expedition and an Escape?", a: "An Expedition is a hosted group journey on a fixed itinerary, with transit from your city and a Host throughout. An Escape is stay-led: you make your own way to a single base, the itinerary starts at check-in, and the pace is yours." },
  { q: "How do I become a member?", a: "Complete any one Expedition or Escape and your membership opens automatically, recorded against the phone number you booked with. Before that, you can request an invitation to the founding batch or come to a Gathering." },
  { q: "What happens at a Gathering?", a: "A supper for twenty-four, a Salon with two short talks and a long conversation, or an evening with your cohort before an Expedition leaves. Seats are requested on the Gatherings page and confirmed personally." },
  { q: "Can I travel solo?", a: "Yes, and many people do. On Expeditions you can choose “Pair me” to share a twin room with another solo traveller of the same gender, or pay the single supplement for a room of your own." },
  { q: "How fit do I need to be?", a: "Each journey states its pace and the longest day on foot. Udaipur and Jaisalmer are easy. Varanasi is moderate. Spiti and Meghalaya are active, with real walking at altitude or on steps." },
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
      kind: t.type === "tour" ? "Expedition" : "Escape",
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
      {/* 01 ─ The invitation ─────────────────────────────────────────── */}
      <HomeHero />

      {/* 02 ─ Manifesto, read by scrolling ───────────────────────────── */}
      <section className="surface-night border-b border-night-line">
        <div className="wrap section grid gap-10 lg:grid-cols-[0.34fr_1fr] lg:gap-20">
          <Meridian lead end className="h-fit max-w-[16rem] lg:mt-3">
            The society
          </Meridian>
          <TextScrub
            className="font-[family-name:var(--font-display)] text-[clamp(1.75rem,4vw,3.25rem)] font-extralight leading-[1.15] tracking-[-0.015em]"
            text="We are not a travel company that added a club. We are a society of people who travel slowly, notice details and return often — and we happen to design every journey ourselves. Small rooms, real access, and a name that means something at the door."
            emphasis={["society", "slowly", "notice", "return", "ourselves", "access", "door"]}
          />
        </div>
      </section>

      {/* 03 ─ Four doors into the society ───────────────────────────── */}
      <section id="society" className="surface-night section scroll-mt-16" aria-labelledby="society-h">
        <div className="wrap grid gap-12 lg:gap-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="grid max-w-3xl gap-5">
              <p data-reveal-item className="t-meta text-champagne">The house</p>
              <h2 data-reveal-item id="society-h" className="t-display-l">
                Four doors in. <em className="italic text-champagne">One society behind them.</em>
              </h2>
            </Reveal>
            <p className="measure max-w-[34ch] text-[0.975rem] text-ivory-muted">
              Travel with us, meet us in your own city, and the Club follows. Choose where to begin.
            </p>
          </div>
          <SocietyIndex doors={DOORS} />
        </div>
      </section>

      {/* 04 ─ A line that runs at the speed you scroll ───────────────── */}
      <div className="surface-night overflow-hidden border-y border-night-line py-6 lg:py-9">
        <VelocityMarquee text="Expeditions · Escapes · Gatherings · The Club · Batch Nº 001 ·" baseSpeed={0.5} />
      </div>

      {/* 05 ─ The Atlas: vertical scroll becomes horizontal travel ───── */}
      <section className="surface-night" aria-labelledby="collection-h">
        <PinnedRail total={dests.length} className="relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden py-16 sm:py-20 lg:h-[100svh] lg:gap-8 lg:py-12">
          <div className="wrap flex flex-wrap items-end justify-between gap-6 pt-2">
            <div className="grid gap-3">
              <p className="t-meta text-champagne">The Atlas</p>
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
                The next dates, <em className="italic text-champagne">and the seats left on them.</em>
              </h2>
              <p data-reveal-item className="text-[0.975rem] leading-relaxed text-ivory-muted">
                Every departure is fixed, small and hosted. Seat counts come straight from the booking ledger.
              </p>
              <div data-reveal-item className="flex flex-wrap gap-3 pt-2">
                <Link href="/tours/" className="btn btn-ghost-night">All Expeditions</Link>
                <Link href="/vacations/" className="btn btn-ghost-night">All Escapes</Link>
              </div>
            </Reveal>
            <LiveDepartures rows={season} />
          </div>
        </section>
      )}

      {/* 07 ─ Six hours that matter ─────────────────────────────────── */}
      <StoryScroll moments={MOMENTS}>
        {MOMENTS.map((m) => (
          <Scene key={m.slug} destination={getDestination(m.slug)} orientation="portrait" sizes="(min-width:1024px) 460px, 100vw" decorative className="absolute inset-0" />
        ))}
      </StoryScroll>

      {/* 08 ─ Gatherings ────────────────────────────────────────────── */}
      <section className="surface-night relative isolate overflow-hidden" aria-labelledby="gather-h">
        <div className="grid lg:min-h-[92svh] lg:grid-cols-2">
          <div className="relative min-h-[60svh] lg:min-h-0">
            <MaskReveal className="absolute inset-0 overflow-hidden">
              <Photo src="/media/home/campfire-circle" sizes="(min-width:1024px) 50vw, 100vw" position="55% 60%" />
            </MaskReveal>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-night-900 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-night-900/30" />
            <p className="t-meta absolute bottom-6 left-5 text-ivory/80 md:left-8">Fireside · Spiti · One night on every Expedition</p>
          </div>
          <div className="wrap grid content-center gap-10 py-16 lg:px-16 lg:py-24 xl:px-20">
            <Reveal className="grid gap-5">
              <p data-reveal-item className="t-meta text-champagne">Gatherings</p>
              <h2 data-reveal-item id="gather-h" className="t-display-l">
                Between journeys, <em className="italic text-champagne">we keep a table.</em>
              </h2>
              <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/80">
                The society meets in its own cities: suppers built around a place in the collection, salons with people
                worth meeting, and an evening with your cohort before you leave.
              </p>
            </Reveal>
            <Reveal as="ul" stagger={0.1} className="grid border-t border-night-line">
              {GATHERINGS.slice(0, 3).map((g) => (
                <li key={g.slug} data-reveal-item className="border-b border-night-line">
                  <Link href={`/gatherings/#rsvp-${g.slug}`} className="group grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-4 py-5">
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
              <Link href="/gatherings/" className="btn btn-primary-night">Request a seat</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 09 ─ The way in ────────────────────────────────────────────── */}
      <section className="surface-night section relative isolate overflow-hidden border-t border-night-line" aria-labelledby="way-h">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Photo src="/media/home/the-pour" className="opacity-[0.12]" position="70% center" />
          <div className="absolute inset-0 bg-gradient-to-b from-night-900 via-night-900/80 to-night-900" />
        </div>
        <div className="wrap grid gap-14">
          <Reveal className="grid max-w-3xl gap-5">
            <p data-reveal-item className="t-meta text-champagne">The way in</p>
            <h2 data-reveal-item id="way-h" className="t-display-l">
              Membership is never bought. <em className="italic text-champagne">It is earned on the road.</em>
            </h2>
          </Reveal>
          <Reveal as="ol" stagger={0.12} className="grid gap-px bg-night-line md:grid-cols-3">
            {WAY_IN.map((w) => (
              <li key={w.step} data-reveal-item className="grid content-start gap-5 bg-night-900 p-7 lg:p-10">
                <span className="font-[family-name:var(--font-display)] text-[3.5rem] font-extralight italic leading-none text-champagne/80">{w.step}</span>
                <span className="grid gap-2">
                  <span className="t-heading-l text-ivory">{w.title}</span>
                  <span className="t-meta text-champagne">{w.tier}</span>
                </span>
                <p className="text-[0.975rem] leading-relaxed text-ivory-muted">{w.line}</p>
              </li>
            ))}
          </Reveal>
          <div className="flex flex-wrap gap-3">
            <Link href="/club/#join" className="btn btn-primary-night">Request an invitation</Link>
            <Link href="/members/" className="btn btn-ghost-night">Already travelled? Sign in</Link>
          </div>
        </div>
      </section>

      {/* 10 ─ The card — kept for late, as it is on the road ──────────── */}
      <section className="surface-night section relative isolate overflow-hidden border-t border-night-line" aria-labelledby="card-h">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Photo src="/media/home/the-table" className="opacity-[0.18]" />
          <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/92 to-night-900/70" />
        </div>
        <div className="wrap grid items-center gap-14 lg:grid-cols-[1fr_minmax(0,380px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">The last dinner</p>
            <h2 data-reveal-item id="card-h" className="t-display-l">
              And at the end, <em className="italic text-champagne">a card with your name on it.</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/80">
              Every place in the Atlas has a number. On the final evening your Host hands you a card printed with it,
              your name and your dates. It is not merchandise. It is how the society knows you were there.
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

      {/* 11 ─ Promises ──────────────────────────────────────────────── */}
      <section className="surface-paper section" aria-labelledby="why-h">
        <div className="wrap grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">The house rules</p>
            <h2 data-reveal-item id="why-h" className="t-display-m">
              Four promises, <em className="font-normal italic">kept plainly.</em>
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

      {/* 12 ─ Journal ───────────────────────────────────────────────── */}
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="stories-h">
        <div className="wrap grid gap-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="grid gap-5">
              <p data-reveal-item className="t-meta text-brass">The Journal</p>
              <h2 data-reveal-item id="stories-h" className="t-display-m">
                Read before <em className="font-normal italic">you go.</em>
              </h2>
            </Reveal>
            <Link href="/stories/" className="link-arrow">
              The whole Journal <Icon name="arrow" size={16} />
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

      {/* 14 ─ The Concierge ─────────────────────────────────────────── */}
      <section id="enquire" className="surface-night relative isolate overflow-hidden" aria-labelledby="enquire-h">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Photo src="/media/home/first-light-friends" position="center 60%" />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/90 via-night-900/65 to-night-900/40" />
        <div className="wrap section grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">The Concierge</p>
            <h2 data-reveal-item id="enquire-h" className="t-display-l">
              Tell us where you would <em className="italic text-champagne">like to be.</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ivory/85">
              Not sure which door is yours? Say what you like and when you are free. A person, not a form, will write
              back — usually within a day.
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
