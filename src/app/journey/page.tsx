import Link from "next/link";
import { Photo } from "@/components/media/Photo";
import { Icon } from "@/components/ui/Icon";
import { MILESTONES } from "@/data/journey";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Our journey — how One X Destiny works",
  description: "What One X Destiny is, how a trip works from first look to the last evening, and the promises behind it.",
  path: "/journey/",
});

const STEPS = [
  { title: "Find your trip", line: "See the dates, the starting price and the seats still free, from your own city." },
  { title: "Book your seat", line: "Pick a departure, add your travellers and pay for the trip." },
  { title: "Get ready", line: "We keep your booking, invoice and support questions together in your account." },
  { title: "Travel hosted", line: "On every tour, one named Host is with you from the first day to the last." },
  { title: "Keep the card", line: "A numbered Destination Card marks the journey you finished." },
];

const PROMISES = [
  ["Fixed dates", "Every trip shows its date and group size up front."],
  ["Small groups", "Tours run with 20 people at most. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
  ["Earned membership", "The Club opens with your first completed trip. It is never sold."],
];

export default function JourneyPage() {
  return (
    <div className="surface-paper pt-28 pb-20 sm:pt-32">
      <div className="wrap grid gap-20 lg:gap-28">
        <header className="grid items-end gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div className="grid gap-5">
            <p className="t-meta text-crimson">Our journey</p>
            <h1 className="t-display-l text-ink">
              Places worth <em className="italic text-crimson">keeping.</em>
            </h1>
            <p className="max-w-md text-[1.0625rem] leading-relaxed text-ink-soft">
              One X Destiny is a travel club built around real trips: small groups, fixed dates and a Host who knows the place.
            </p>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-paper-100">
            <Photo src="/media/home/first-light-friends" sizes="(min-width:1024px) 55vw, 100vw" priority />
          </div>
        </header>

        {MILESTONES.length > 0 && (
          <section aria-labelledby="story-h" className="grid gap-10">
            <h2 id="story-h" className="t-display-m text-ink">How we got here</h2>
            <ol className="grid gap-8 border-l-2 border-crimson/30 pl-6 sm:pl-10">
              {MILESTONES.map((m) => (
                <li key={m.when + m.title} className="relative grid gap-1">
                  <span aria-hidden="true" className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full bg-crimson sm:-left-[47px]" />
                  <p className="t-meta text-crimson">{m.when}</p>
                  <h3 className="t-heading-m text-ink">{m.title}</h3>
                  <p className="max-w-xl text-sm text-ink-muted">{m.line}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section aria-labelledby="works-h" className="grid gap-10">
          <div className="grid gap-3">
            <p className="t-meta text-crimson">How it works</p>
            <h2 id="works-h" className="t-display-m text-ink">
              From first look <em className="italic text-crimson">to last evening.</em>
            </h2>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid content-start gap-3 rounded-3xl bg-paper-100 p-6">
                <span className="text-3xl font-semibold text-crimson">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-semibold text-ink">{s.title}</h3>
                <p className="text-sm leading-relaxed text-ink-muted">{s.line}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="promise-h" className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="relative min-h-80 overflow-hidden rounded-[2rem] bg-paper-100">
            <div className="absolute inset-0">
              <Photo src="/media/home/the-table" sizes="(min-width:1024px) 50vw, 100vw" />
            </div>
          </div>
          <div className="grid content-center gap-6">
            <h2 id="promise-h" className="t-display-m text-ink">What we hold to.</h2>
            <dl className="grid border-t border-paper-line">
              {PROMISES.map(([k, v]) => (
                <div key={k} className="grid gap-1 border-b border-paper-line py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                  <dt className="font-semibold text-crimson">{k}</dt>
                  <dd className="text-sm text-ink-muted">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="grid justify-items-center gap-5 rounded-[2rem] bg-crimson px-6 py-14 text-center text-ivory">
          <h2 className="text-3xl font-semibold sm:text-4xl">Your journey starts with one trip.</h2>
          <Link href="/tours/" className="inline-flex items-center gap-2 rounded-full bg-ivory px-6 py-3 text-sm font-semibold text-crimson">
            See upcoming trips <Icon name="arrow" size={16} />
          </Link>
        </section>
      </div>
    </div>
  );
}
