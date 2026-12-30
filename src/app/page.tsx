import { Signpost } from "@/components/art/Signpost";
import Link from "next/link";
import { Suspense } from "react";
import { Scene } from "@/components/art/Scene";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Card3D } from "@/components/card/Card3D";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { HomeHero } from "@/components/home/HomeHero";
import { UpcomingTripsRail, type UpcomingTripCardData } from "@/components/home/UpcomingTripsRail";
import { SocietyIndex, type Door } from "@/components/home/SocietyIndex";
import { Photo } from "@/components/media/Photo";
import { JsonLd } from "@/components/seo/JsonLd";
import { SignInTrigger } from "@/components/layout/CustomerHeaderProfile";
import { Reveal, ScrubOpen } from "@/components/scroll/primitives";
import { JoinSteps } from "@/components/home/JoinSteps";
import { StoryCard } from "@/components/story/StoryCard";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { originName } from "@/data/origins";
import { allTrips, getTrip, isOwnWay, nextDeparture, todayInIndia, tripPath } from "@/data/queries";
import { STORIES } from "@/data/stories";
import type { FaqItem } from "@/data/types";
import { dateRange, dateRangeTitle, rupees, year } from "@/lib/format";
import { faqLd, pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: `${SITE.name}: small-group trips in India and abroad`,
  description:
    "Small-group tours and private holidays on fixed dates: Spiti, Jaisalmer, Kutch and Varanasi in India, and Thailand, Dubai, Singapore and Vietnam abroad.",
  path: "/",
  absoluteTitle: true,
});

/* ── What we do: the three things, in plain words ──────────────────── */
const DOORS: Door[] = [
  {
    title: "Tours",
    href: "/tours/",
    line: "Hosted group trips on fixed dates. Small groups, one host the whole way.",
    meta: "Fixed dates · 20 people at most",
    image: "/media/home/peaks-above-cloud",
    cta: "See tours",
  },
  {
    title: "Vacations",
    href: "/vacations/",
    line: "Stay in one great place at your own pace, with just your group.",
    meta: "Your group · 5–8 nights",
    image: "/media/home/terrace-daybeds",
    cta: "See vacations",
  },
  {
    title: "The Club",
    href: "/club/",
    line: "Perks that start with your first trip — credit, early dates, a members' card.",
    meta: "From your first trip",
    image: "/media/home/the-pour",
    cta: "About the club",
  },
];

/* How joining works — plain, three steps. */
const WAY_IN = [
  { step: "I", title: "Start", line: "Request an invite, or book a trip. You begin with a ₹5,000 travel credit." },
  { step: "II", title: "Travel once", line: "Finish one trip and you're a member — early dates, ₹5,000 credit per trip, a members' card." },
  { step: "III", title: "Come back", line: "After three trips: first pick of new dates and a direct line to your trip planner." },
];

const PROMISES = [
  ["Fixed dates", "Every trip has a date, a group size and a minimum — all shown up front."],
  ["A host throughout", "One person with you from the first day to the last."],
  ["Small groups", "Tours run with 20 people at most, often fewer. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
];

const HOME_FAQ: FaqItem[] = [
  { q: "Do you still do normal tours and vacations?", a: "Yes. Tours are hosted group trips on fixed dates. Vacations are stays you make your own way to, at your own pace. The club is simply the perks you get for travelling with us — you don't have to be a member to book." },
  { q: "What's the difference between a tour and a vacation?", a: "A tour is a hosted group trip on a set route, with travel from your city and a host throughout. A vacation is stay-led: you reach one base yourself and set your own pace." },
  { q: "How do I become a member?", a: "Finish any one tour or vacation and you're a member automatically, tied to the phone number you booked with. Before that, you can request an invite." },
  { q: "Can I travel solo?", a: "Yes, and many people do. On tours you can share a twin room with another solo traveller of the same gender, or pay a single supplement for a room of your own." },
  { q: "How fit do I need to be?", a: "Each trip lists its pace and the longest day on foot. Udaipur and Jaisalmer are easy. Varanasi is moderate. Spiti and Meghalaya involve real walking at altitude or on steps." },
];

/** Next departure per trip, soonest first — the static base for the live ledger. */
function seasonRows(limit = 8): UpcomingTripCardData[] {
  const today = todayInIndia();
  const rows: (UpcomingTripCardData & { sort: string })[] = [];
  for (const t of allTrips()) {
    const dep = [...t.departures]
      .sort((a, b) => a.start.localeCompare(b.start))
      .find((d) => d.start > today && d.origins.some((o) => o.status === "open" || o.status === "confirmed"));
    if (!dep) continue;
    const d = getDestination(t.destination);
    const open = dep.origins.filter((o) => o.status === "open" || o.status === "confirmed");
    rows.push({
      key: `${t.slug}-${dep.id}`,
      slug: t.slug,
      sort: dep.start,
      tripName: t.name,
      href: tripPath(t),
      kind: t.type === "tour" ? "Tour" : "Vacation",
      days: t.days,
      destNumber: d.number,
      destCity: d.city,
      destination: d,
      dates: `${dateRangeTitle(dep.start, dep.end)} ${year(dep.start)}`,
      cities: isOwnWay(t) ? "Make your own way" : `From ${open.map((o) => originName(o.city)).join(" · ")}`,
      price: rupees(Math.min(...open.map((o) => o.pricePerPerson))),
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
  const season = seasonRows(6);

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

  // Each part sits in its own <Suspense> so a phone can wake them one at a time, and first the one that's tapped.
  return (
    <>
      {/* 01 ─ Hero ───────────────────────────────────────────────────── */}
      <Suspense>
        <HomeHero />
      </Suspense>

      {/* 02 ─ Upcoming trips, and seats left (Image cards rail) ─────── */}
      {season.length > 0 && (
        <Suspense>
          <UpcomingTripsRail trips={season} />
        </Suspense>
      )}

      {/* 03 ─ What we do ─────────────────────────────────────────────── */}
      <Suspense>
        <section id="society" className="surface-paper section scroll-mt-16 border-b border-paper-line" aria-labelledby="society-h">
          <div className="wrap grid gap-12 lg:gap-16">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <Reveal className="grid max-w-3xl gap-5">
                <p data-reveal-item className="t-meta text-crimson">What we do</p>
                <h2 data-reveal-item data-split id="society-h" className="t-display-l text-ink">
                  Three ways to <em className="italic text-crimson">travel with us.</em>
                </h2>
              </Reveal>
              <p className="measure max-w-[32ch] text-[0.975rem] text-ink-muted">
                Join a tour or book a vacation. The club follows.
              </p>
            </div>
            <SocietyIndex doors={DOORS} />
          </div>
        </section>
      </Suspense>

      {/* 09 ─ How joining works ─────────────────────────────────────── */}
      <Suspense>
        <section className="surface-paper section relative isolate overflow-hidden border-b border-paper-line" aria-labelledby="way-h">
          <div className="wrap grid gap-14">
            <Reveal className="grid max-w-3xl gap-5">
              <p data-reveal-item className="t-meta text-crimson">Joining</p>
              <h2 data-reveal-item data-split id="way-h" className="t-display-l text-ink">
                The club is <em className="italic text-crimson">earned, not bought.</em>
              </h2>
            </Reveal>
            <JoinSteps steps={WAY_IN} />
            <div className="flex flex-wrap gap-3">
              <Link href="/club/#join" className="btn btn-crimson">Join the club</Link>
              <SignInTrigger className="btn btn-ghost-paper">Already travelled? Sign in</SignInTrigger>
            </div>
          </div>
        </section>
      </Suspense>

      {/* 10 ─ The card ──────────────────────────────────────────────── */}
      <Suspense>
        <section className="surface-paper bg-paper-100/50 section relative isolate overflow-hidden border-b border-paper-line" aria-labelledby="card-h">
          <div className="wrap grid items-center gap-14 lg:grid-cols-[1fr_minmax(0,380px)] lg:gap-24">
            <Reveal className="grid gap-6">
              <p data-reveal-item className="t-meta text-crimson">At the end</p>
              <h2 data-reveal-item data-split id="card-h" className="t-display-l text-ink">
                A card with <em className="italic text-crimson">your name on it.</em>
              </h2>
              <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-soft">
                Every destination has a number. On the last night, your host gives you a card with that number, your name
                and your dates — yours to keep.
              </p>
              <div data-reveal-item>
                <Link href="/about/#the-card" className="link-arrow text-crimson">
                  How the card works <Icon name="arrow" size={16} />
                </Link>
              </div>
            </Reveal>
            <div className="mx-auto w-full max-w-[340px] lg:max-w-none">
              <Card3D
                scrollTurn
                tone="paper"
                label={`The Destination ${sampleDest.number} card, ${sampleDest.city}`}
                front={<CardFront data={card} idSuffix="home" />}
                back={<CardBack data={card} />}
              />
            </div>
          </div>
        </section>
      </Suspense>

      {/* 11 ─ What you can count on ──────────────────────────────────── */}
      <Suspense>
        <section className="surface-paper section" aria-labelledby="why-h">
          <div className="wrap grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
            <Reveal className="grid content-start gap-5">
              <p data-reveal-item className="t-meta text-brass">What you get</p>
              <h2 data-reveal-item data-split id="why-h" className="t-display-m">
                What you can <em className="font-normal italic">count on.</em>
              </h2>
            </Reveal>
            <Reveal as="ol" stagger={0.1} className="grid border-t border-ink/80">
              {PROMISES.map(([k, v]) => (
                <li key={k} data-reveal-item className="grid gap-2 border-b border-paper-line py-6 sm:grid-cols-[220px_1fr] sm:items-baseline sm:gap-6">
                  <span className="t-heading-m">{k}</span>
                  <span className="text-ink-muted">{v}</span>
                </li>
              ))}
            </Reveal>
          </div>
        </section>
      </Suspense>

      {/* 12 ─ Stories ───────────────────────────────────────────────── */}
      <Suspense>
        <section className="surface-paper section border-t border-paper-line" aria-labelledby="stories-h">
          <div className="wrap grid gap-12">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <Reveal className="grid gap-5">
                <p data-reveal-item className="t-meta text-brass">Stories</p>
                <h2 data-reveal-item data-split id="stories-h" className="t-display-m">
                  Read before <em className="font-normal italic">you go.</em>
                </h2>
              </Reveal>
              <Link href="/stories/" className="link-arrow">
                All stories <Icon name="arrow" size={16} />
              </Link>
            </div>
            {/* Phones: the stories stack, each sliding up over the last. */}
            <div className="grid gap-6 md:grid-cols-3 md:gap-12">
              {STORIES.slice(0, 3).map((s, i) => (
                <div key={s.slug} className="sticky self-start md:static" style={{ top: `${84 + i * 14}px` }}>
                  <StoryCard story={s} />
                </div>
              ))}
            </div>
          </div>
        </section>
      </Suspense>

      {/* 13 ─ Questions ─────────────────────────────────────────────── */}
      <Suspense>
        <section className="surface-paper section border-t border-paper-line" aria-labelledby="faq-h">
          <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
            <Reveal className="grid content-start gap-5">
              <p data-reveal-item className="t-meta text-brass">Before you ask</p>
              <h2 data-reveal-item data-split id="faq-h" className="t-display-m">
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
      </Suspense>

      {/* 14 ─ Ask us ────────────────────────────────────────────────── */}
      <Suspense>
        <section id="enquire" className="surface-paper bg-paper-100/60 relative isolate overflow-hidden border-t border-paper-line" aria-labelledby="enquire-h">
          <div className="wrap section grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
            <Reveal className="grid gap-6">
              <p data-reveal-item className="t-meta text-crimson">Ask us</p>
              <h2 data-reveal-item data-split id="enquire-h" className="t-display-l text-ink">
                Not sure <em className="italic text-crimson">where to go?</em>
              </h2>
              <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-soft">
                Tell us what you like and when you&rsquo;re free. A real person replies, usually within a day.
              </p>
              <Signpost className="mt-2 hidden h-auto w-full max-w-[360px] lg:block" />
            </Reveal>
            <div className="oxd-card">
              <div className="oxd-card__surface border border-paper-line/45 p-5 sm:p-7">
                <EnquiryForm tone="paper" id="home-enquiry" trips={enquiryTrips()} places={enquiryPlaces()} />
              </div>
            </div>
          </div>
        </section>
      </Suspense>

      <JsonLd data={faqLd(HOME_FAQ)} />
    </>
  );
}
