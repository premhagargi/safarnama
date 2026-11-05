import Link from "next/link";
import { GatheringRsvp } from "@/components/gatherings/GatheringRsvp";
import { Photo } from "@/components/media/Photo";
import { MaskReveal, Parallax, Reveal } from "@/components/scroll/primitives";
import { Icon } from "@/components/ui/Icon";
import { GATHERINGS } from "@/data/gatherings";
import { originName } from "@/data/origins";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Gatherings — suppers, salons and travel meetups",
  description:
    "ONEX Gatherings: members' suppers, salons with founders and photographers, pre-departure evenings with your cohort, and a season's-end homecoming. Small rooms in Delhi, Mumbai, Bengaluru and Hyderabad.",
  path: "/gatherings/",
});

const HOUSE_RULES = [
  ["Seats are confirmed by a person", "Every request is read and answered on WhatsApp. If an evening is full, you are first for the next."],
  ["Members first, then applicants", "Members and their guests are seated first. Applicants to the Club fill the remaining chairs."],
  ["Small rooms, on purpose", "Twenty-four at a table, forty at a Salon. Large enough to meet someone new, small enough to remember them."],
];

export default function GatheringsPage() {
  return (
    <>
      {/* ── Opener ───────────────────────────────────────────── */}
      <section className="surface-night relative isolate flex min-h-[92svh] items-end overflow-hidden">
        <div className="absolute inset-0 -z-20">
          <Parallax speed={0.25} className="absolute -inset-y-[8%] inset-x-0">
            <Photo src="/media/home/the-bar" priority position="center 40%" />
          </Parallax>
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-900 via-night-900/55 to-night-900/30" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900/80 via-night-900/30 to-transparent" />

        <div className="wrap pb-16 pt-36 lg:pb-24">
          <Reveal className="grid max-w-3xl gap-6">
            <p data-reveal-item className="t-meta flex items-center gap-2.5 text-champagne">
              <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
              Gatherings · Suppers, salons &amp; city evenings
            </p>
            <h1 data-reveal-item className="t-display-xl text-ivory">
              The society, <em className="italic text-champagne">off the road.</em>
            </h1>
            <p data-reveal-item className="measure t-body-l text-ivory/80">
              Travel is half of it. The other half happens at a table in your own city: suppers built around a place,
              salons with people worth meeting, and an evening with your cohort before you leave.
            </p>
            <div data-reveal-item className="flex flex-wrap gap-3 pt-2">
              <a href="#rsvp" className="btn btn-primary-night">
                Request a seat
              </a>
              <a href="#formats" className="btn btn-ghost-night">
                See the evenings
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Formats ──────────────────────────────────────────── */}
      <section id="formats" className="surface-night section border-t border-night-line" aria-labelledby="formats-h">
        <div className="wrap grid gap-16 lg:gap-28">
          <Reveal className="grid max-w-3xl gap-5">
            <p data-reveal-item className="t-meta text-champagne">Five evenings</p>
            <h2 data-reveal-item id="formats-h" className="t-display-l">
              Each one with a reason <em className="italic text-champagne">to be in the room.</em>
            </h2>
          </Reveal>

          <ol className="grid gap-20 lg:gap-32">
            {GATHERINGS.map((g, i) => {
              const flip = i % 2 === 1;
              return (
                <li key={g.slug} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-16">
                  <div className={`lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>
                    <MaskReveal className="relative aspect-[4/3] overflow-hidden">
                      <Photo src={g.image} sizes="(min-width:1024px) 58vw, 100vw" />
                      <span className="t-meta absolute left-5 top-5 bg-night-900/70 px-2.5 py-1.5 text-champagne backdrop-blur-sm">
                        {g.number}
                      </span>
                    </MaskReveal>
                  </div>
                  <Reveal className={`grid content-center gap-5 lg:col-span-5 ${flip ? "lg:order-1" : ""}`}>
                    <p data-reveal-item className="t-meta text-champagne">
                      {g.kicker}
                    </p>
                    <h3 data-reveal-item className="t-display-m">
                      {g.title}
                    </h3>
                    <p data-reveal-item className="font-[family-name:var(--font-display)] text-[1.35rem] font-extralight leading-snug text-ivory/90">
                      {g.line}
                    </p>
                    <p data-reveal-item className="text-[1rem] leading-relaxed text-ivory-muted">
                      {g.detail}
                    </p>
                    <dl data-reveal-item className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-night-line pt-5 text-[0.9375rem]">
                      <div>
                        <dt className="t-meta text-ivory-muted">How often</dt>
                        <dd className="mt-1 text-ivory">{g.cadence}</dd>
                      </div>
                      <div>
                        <dt className="t-meta text-ivory-muted">The room</dt>
                        <dd className="mt-1 text-ivory">{g.size}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="t-meta text-ivory-muted">Where</dt>
                        <dd className="mt-1 text-ivory">
                          {g.cities.length ? g.cities.map(originName).join(" · ") : "On the road"}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="t-meta text-ivory-muted">Next evening</dt>
                        <dd className="mt-1 text-ivory">
                          {g.next ? `${g.next.date} · ${originName(g.next.city)}` : "Announced to members first"}
                        </dd>
                      </div>
                    </dl>
                    <div data-reveal-item>
                      {g.cities.length ? (
                        <a href={`#rsvp-${g.slug}`} className="link-arrow text-champagne">
                          Request a seat <Icon name="arrow" size={16} />
                        </a>
                      ) : (
                        <Link href="/tours/" className="link-arrow text-champagne">
                          Comes with every Expedition <Icon name="arrow" size={16} />
                        </Link>
                      )}
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ── House rules ──────────────────────────────────────── */}
      <section className="surface-paper section" aria-labelledby="rules-h">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">House rules</p>
            <h2 data-reveal-item id="rules-h" className="t-display-m">
              How a seat <em className="font-normal italic">is kept.</em>
            </h2>
          </Reveal>
          <Reveal as="ol" stagger={0.1} className="grid border-t border-ink/80">
            {HOUSE_RULES.map(([k, v], i) => (
              <li key={k} data-reveal-item className="grid gap-2 border-b border-paper-line py-6 sm:grid-cols-[56px_240px_1fr] sm:items-baseline sm:gap-6">
                <span className="t-meta text-brass">0{i + 1}</span>
                <span className="t-heading-m">{k}</span>
                <span className="text-ink-muted">{v}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── RSVP ─────────────────────────────────────────────── */}
      <section id="rsvp" className="surface-night relative isolate overflow-hidden" aria-labelledby="rsvp-h">
        {GATHERINGS.map((g) => (
          <span key={g.slug} id={`rsvp-${g.slug}`} className="absolute top-0" aria-hidden />
        ))}
        <div className="absolute inset-0 -z-20">
          <Photo src="/media/home/the-table" className="opacity-30" />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900 via-night-900/90 to-night-900/60" />
        <div className="wrap section grid items-start gap-12 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-champagne">Request a seat</p>
            <h2 data-reveal-item id="rsvp-h" className="t-display-l">
              Pull up <em className="italic text-champagne">a chair.</em>
            </h2>
            <p data-reveal-item className="measure t-body-l text-ivory/80">
              Tell us which evening and your city. Not a member yet? Request anyway — Gatherings are how most people meet
              the society before they travel with it.
            </p>
            <p data-reveal-item className="text-[0.9375rem] text-ivory-muted">
              Already travelled with us?{" "}
              <Link href="/members/" className="text-ivory underline underline-offset-4">
                Sign in to the Members&rsquo; Room
              </Link>{" "}
              to see your standing.
            </p>
          </Reveal>
          <div className="border border-night-line bg-night-900/80 p-6 backdrop-blur-sm sm:p-8">
            <GatheringRsvp options={GATHERINGS.filter((g) => g.cities.length).map(({ slug, title }) => ({ slug, title }))} />
          </div>
        </div>
      </section>
    </>
  );
}
