import Link from "next/link";
import { CardBack, CardFront, type CardData } from "@/components/card/DestinationCard";
import { Card3D } from "@/components/card/Card3D";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Signpost } from "@/components/art/Signpost";
import { CoverPhoto } from "@/components/art/CoverPhoto";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { HomeCover } from "./HomeCover";
import { HeroSearchBar } from "./HeroSearchBar";
import { LeaveList } from "./LeaveList";
import { SocietyIndex, type Door } from "./SocietyIndex";
import { JsonLd } from "@/components/seo/JsonLd";
import { SignInTrigger } from "@/components/layout/CustomerHeaderProfile";
import { StoryCard } from "@/components/story/StoryCard";
import { Faq } from "@/components/ui/Faq";
import { getDestination } from "@/data/destinations";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { leaveTripsByCity } from "@/data/leave-trips";
import { getTrip, nextDeparture } from "@/data/queries";
import { STORIES } from "@/data/stories";
import type { FaqItem } from "@/data/types";
import { dateRange, year } from "@/lib/format";
import { faqLd } from "@/lib/seo";

/* ── What we do: the three things, in plain words ──────────────────── */
const DOORS: Door[] = [
  {
    title: "Tours",
    href: "/tours/",
    line: "Hosted group trips on fixed dates, with one host the whole way.",
    meta: "20 people at most",
    image: "/media/home/peaks-above-cloud",
    cta: "See tours",
  },
  {
    title: "Vacations",
    href: "/vacations/",
    line: "Stay in one great place at your own pace, with just your group.",
    meta: "Just your group, 5 to 8 nights",
    image: "/media/home/terrace-daybeds",
    cta: "See vacations",
  },
  {
    title: "The Club",
    href: "/club/",
    line: "Perks that start with your first trip: credit, early dates and a members' card.",
    meta: "From your first trip",
    image: "/media/home/first-light-friends",
    cta: "About the club",
  },
];

/* What the club gives, by how often you've travelled. */
const CLUB_STEPS = [
  ["Before your first trip", "A ₹5,000 travel credit when you request an invite or book."],
  ["After one trip", "You're a member: early dates, ₹5,000 credit a trip and a members' card."],
  ["After three trips", "First pick of new dates, and a direct line to your trip planner."],
];

const PROMISES = [
  ["Fixed dates", "Every trip has a date, a group size and a minimum, all shown up front."],
  ["A host throughout", "One person with you from the first day to the last."],
  ["Small groups", "Tours run with 20 people at most, often fewer. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
];

const HOME_FAQ: FaqItem[] = [
  { q: "Do you still do normal tours and vacations?", a: "Yes. Tours are hosted group trips on fixed dates. Vacations are stays you make your own way to, at your own pace. The club is simply the perks you get for travelling with us, so you don't have to be a member to book." },
  { q: "What's the difference between a tour and a vacation?", a: "A tour is a hosted group trip on a set route, with travel from your city and a host throughout. A vacation is stay-led: you reach one base yourself and set your own pace." },
  { q: "How do I become a member?", a: "Finish any one tour or vacation and you're a member automatically, tied to the phone number you booked with. Before that, you can request an invite." },
  { q: "Can I travel solo?", a: "Yes, and many people do. On tours you can share a twin room with another solo traveller of the same gender, or pay a single supplement for a room of your own." },
  { q: "How fit do I need to be?", a: "Each trip lists its pace and the longest day on foot. Udaipur and Jaisalmer are easy. Varanasi is moderate. Spiti and Meghalaya involve real walking at altitude or on steps." },
];

export function HomePage() {
  const byCity = leaveTripsByCity();
  // Only the photos some city opens on are sent to the browser, and only the one on show is downloaded.
  const leads = [...new Set(Object.values(byCity).flatMap((trips) => (trips[0] ? [trips[0].destination] : [])))];
  const photos = Object.fromEntries(leads.map((place) => [place, <CoverPhoto key={place} destination={getDestination(place)} />]));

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
      <HomeCover byCity={byCity} photos={photos} />
      <div className="relative bg-paper-0">
        <div className="wrap relative z-10 px-5 md:px-8 md:pt-2 xl:px-14">
          <Link href="/search/" className="flex min-h-14 items-center gap-3.5 rounded-full bg-paper-100 px-5 text-base text-ink-soft transition-[background-color,transform] hover:bg-paper-line active:scale-[0.985] md:hidden">
            <HouseIcon name="search" size={21} className="flex-none text-ink" />
            Where do you want to go?
          </Link>
          <div className="hidden md:block">
            <HeroSearchBar />
          </div>
        </div>
        <LeaveList byCity={byCity} />
      </div>

      {/* What we do */}
      <section id="society" className="scroll-mt-16 bg-paper-0 pb-16 lg:pb-28" aria-labelledby="society-h">
        <div className="wrap grid gap-3 px-5 md:px-8 lg:gap-8 xl:px-14">
          <h2 id="society-h" className="h-section">Three ways to travel with us</h2>
          <SocietyIndex doors={DOORS} />
        </div>
      </section>

      {/* The club, and the card at the end of a trip */}
      <section className="bg-paper-0" aria-labelledby="way-h">
        <div className="oxd-hill bg-honey-soft">
          <div className="wrap grid items-center gap-12 px-5 pb-20 pt-16 md:px-8 lg:grid-cols-[1fr_minmax(0,360px)] lg:gap-24 lg:py-24 xl:px-14">
            <div className="grid gap-7">
              <h2 id="way-h" className="h-section">The club is earned, not bought</h2>
              <dl className="grid gap-5">
                {CLUB_STEPS.map(([when, what]) => (
                  <div key={when} className="grid gap-0.5 sm:grid-cols-[14rem_1fr] sm:gap-6">
                    <dt className="text-[1.0625rem] font-semibold tracking-[-0.01em] text-ink">{when}</dt>
                    <dd className="max-w-[46ch] text-[1.0625rem] leading-normal text-ink-soft">{what}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
                <Link href="/club/#join" className="inline-flex min-h-12 items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
                  Join the club
                </Link>
                <SignInTrigger className="inline-flex min-h-12 cursor-pointer items-center text-base font-semibold text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
                  Already travelled? Sign in
                </SignInTrigger>
              </div>
            </div>
            <div className="grid gap-5">
              <div className="mx-auto w-full max-w-[290px] lg:max-w-none">
                <Card3D
                  tone="paper"
                  label={`The Destination ${sampleDest.number} card, ${sampleDest.city}`}
                  front={<CardFront data={card} idSuffix="home" />}
                  back={<CardBack data={card} />}
                />
              </div>
              <p className="mx-auto max-w-[34ch] text-center text-[0.9375rem] leading-normal text-ink-soft">
                On the last night your host gives you a card with the place, your name and your dates.{" "}
                <Link href="/about/#the-card" className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 whitespace-nowrap hover:decoration-ink">
                  How it works
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* What you can count on */}
      <section className="bg-paper-0 py-16 lg:py-28" aria-labelledby="why-h">
        <div className="wrap grid gap-6 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 xl:px-14">
          <h2 id="why-h" className="h-section">What you can count on</h2>
          <dl className="grid">
            {PROMISES.map(([k, v]) => (
              <div key={k} className="grid gap-1 border-b border-paper-line/70 py-5 first:pt-0 last:border-b-0 sm:grid-cols-[13rem_1fr] sm:gap-6 lg:first:pt-2">
                <dt className="text-lg font-semibold tracking-[-0.015em] text-ink">{k}</dt>
                <dd className="max-w-[52ch] text-[1.0625rem] leading-normal text-ink-soft">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Stories */}
      <section className="bg-paper-0 pb-16 lg:pb-28" aria-labelledby="stories-h">
        <div className="wrap grid gap-6 px-5 md:px-8 lg:gap-10 xl:px-14">
          <div className="flex items-baseline justify-between gap-6">
            <h2 id="stories-h" className="h-section">Read before you go</h2>
            <Link href="/stories/" className="inline-flex min-h-11 flex-none items-center text-base font-semibold text-crimson underline-offset-4 hover:underline">
              All stories
            </Link>
          </div>
          <div className="grid gap-9 md:grid-cols-3 md:gap-8 lg:gap-12">
            {STORIES.slice(0, 3).map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        </div>
      </section>

      {/* Ask us */}
      <section id="enquire" className="scroll-mt-16 bg-paper-0" aria-labelledby="enquire-h">
        <div className="oxd-hill bg-sage-soft">
          <div className="wrap grid items-center gap-8 px-5 py-16 md:px-8 lg:grid-cols-[1fr_minmax(0,540px)] lg:gap-24 lg:py-32 xl:px-14">
            <div className="grid gap-4">
              <h2 id="enquire-h" className="h-section">Not sure where to go?</h2>
              <p className="max-w-[40ch] text-lg leading-normal text-ink-soft">
                Tell us what you like and when you&rsquo;re free. A real person replies, usually within a day.
              </p>
              <Signpost className="mt-4 hidden h-auto w-full max-w-[380px] lg:block" />
            </div>
            <div className="rounded-[28px] bg-paper-0 p-5 sm:p-8">
              <EnquiryForm tone="paper" id="home-enquiry" trips={enquiryTrips()} places={enquiryPlaces()} />
            </div>
          </div>
        </div>
      </section>

      {/* Questions */}
      <section className="bg-paper-0 py-16 lg:py-28" aria-labelledby="faq-h">
        <div className="wrap grid gap-6 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 xl:px-14">
          <div className="grid content-start gap-3">
            <h2 id="faq-h" className="h-section">Common questions</h2>
            <p className="max-w-[40ch] text-[1.0625rem] text-ink-soft">
              More on <Link href="/help/" className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">Help</Link> and the{" "}
              <Link href="/policies/cancellation/" className="font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">cancellation policy</Link>.
            </p>
          </div>
          <Faq items={HOME_FAQ} />
        </div>
      </section>

      <JsonLd data={faqLd(HOME_FAQ)} />
    </>
  );
}
