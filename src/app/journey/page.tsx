import Link from "next/link";
import { Photo } from "@/components/media/Photo";
import { PageHero } from "@/components/layout/PageHero";
import { Rows, SplitSection } from "@/components/ui/Rows";
import { MILESTONES } from "@/data/journey";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Our journey — how One X Destiny works",
  description: "What One X Destiny is, how a trip works from first look to the last evening, and the promises behind it.",
  path: "/journey/",
});

const STEPS = [
  ["Find your trip", "The dates, the price and the seats still free, from your own city."],
  ["Book your seat", "Pick a date, say who’s coming and pay."],
  ["Get ready", "Your booking, invoice and questions stay together in your account."],
  ["Go", "On every tour, one host is with you from the first day to the last."],
  ["Keep the card", "A numbered card marks the trip you finished."],
] as const;

const PROMISES = [
  ["Fixed dates", "Every trip shows its date and group size up front."],
  ["Small groups", "Tours run with 20 people at most. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
  ["Earned membership", "The club opens with your first finished trip. It’s never sold."],
] as const;

const photo = "relative aspect-[4/3.2] w-full overflow-hidden rounded-[28px] bg-paper-100 lg:aspect-[16/8] lg:rounded-[36px]";

export default function JourneyPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Our journey", href: "/journey/" }]}
        title="Places worth keeping."
        intro="One X Destiny is a travel club built around real trips: small groups, fixed dates and a host who knows the place."
        tone="sky"
      />
      <div className="bg-paper-0 pt-10 lg:pt-16">
        <div className="wrap px-5 md:px-8 xl:px-14">
          <div className={photo}>
            <Photo src="/media/home/first-light-friends" sizes="(min-width:1280px) 1328px, 100vw" priority />
          </div>
        </div>
      </div>

      {MILESTONES.length > 0 ? (
        <SplitSection id="story" title="How we got here">
          <Rows ordered items={MILESTONES.map((m) => [m.when, <span key={m.title}><span className="font-semibold text-ink">{m.title}.</span> {m.line}</span>] as const)} />
        </SplitSection>
      ) : null}

      <SplitSection id="works" title="From first look to last evening">
        <Rows items={STEPS} ordered />
      </SplitSection>

      <div className="bg-paper-0">
        <div className="wrap px-5 md:px-8 xl:px-14">
          <div className={photo}>
            <Photo src="/media/home/the-table" sizes="(min-width:1280px) 1328px, 100vw" />
          </div>
        </div>
      </div>

      <SplitSection id="promise" title="What we hold to">
        <div className="grid gap-8">
          <Rows items={PROMISES} />
          <Link href="/tours/" className="inline-flex min-h-12 items-center justify-self-start rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
            See the tours
          </Link>
        </div>
      </SplitSection>
    </>
  );
}
