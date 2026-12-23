import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Scene } from "@/components/art/Scene";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { LineRise, MaskReveal, Parallax, Reveal } from "@/components/scroll/primitives";
import { HeroEntrance } from "@/components/layout/HeroEntrance";
import { StoryCard } from "@/components/story/StoryCard";
import { TripCard } from "@/components/trip/TripCard";
import { Icon } from "@/components/ui/Icon";
import { Fact, Meridian } from "@/components/ui/primitives";
import { DESTINATIONS } from "@/data/destinations";
import { mediaFor } from "@/data/media";
import { originName } from "@/data/origins";
import { enquiryPlaces, enquiryTrips } from "@/data/options";
import { destinationsWithTrips, originsForTrip, tripsForDestination } from "@/data/queries";
import { STORIES } from "@/data/stories";
import { ogCard, pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

export const dynamicParams = false;
export function generateStaticParams() {
  return destinationsWithTrips().map((d) => ({ city: d.slug }));
}
const find = (s: string) => DESTINATIONS.find((d) => d.slug === s);

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const d = find((await params).city);
  if (!d) return {};
  const trips = tripsForDestination(d.slug);
  return pageMetadata({
    title: `${d.city} tour packages: ${trips.length} ${trips.length === 1 ? "trip" : "trips"} with fixed dates`,
    description: `${d.headline} See ${trips.length === 1 ? "the One X Destiny trip" : `all ${trips.length} One X Destiny trips`} to ${d.city}, ${d.region}, with dates, days and what's included.`,
    path: `/destinations/${d.slug}/`,
    image: ogCard(`/destinations/${d.slug}/`),
    imageAlt: `${d.city} trips with One X Destiny`,
  });
}

export default async function DestinationPage({ params }: { params: Promise<{ city: string }> }) {
  const d = find((await params).city);
  if (!d) notFound();
  const trips = tripsForDestination(d.slug);
  const stories = STORIES.filter((s) => s.destination === d.slug);
  const media = mediaFor(d.slug);
  const leavesFrom = [...new Set(trips.flatMap((t) => (t.transit === null ? [] : originsForTrip(t))))];

  const all = destinationsWithTrips();
  const idx = all.findIndex((x) => x.slug === d.slug);
  const next = all[(idx + 1) % all.length];

  const lat = Number(d.coordinates.split("°")[0]);
  const lon = Number(d.coordinates.split(" ")[2].replace("°", ""));

  return (
    <div className="relative">
      {/* ── Opening shot ─────────────────────────────────────── */}
      <HeroEntrance pageKey={`dest-${d.slug}`}>
        <section className="surface-night relative isolate min-h-[100svh] overflow-hidden">
          {/* The photo and its shade travel together from the list of places. */}
          <div data-move={`photo:${d.slug}`} className="move-stand-in absolute inset-0 -z-20 overflow-hidden">
            <div data-hero-bg className="absolute -inset-y-[10%] inset-x-0">
              <Parallax speed={0.32} className="absolute inset-0">
                <Scene destination={d} priority video artDirected sizes="100vw" decorative className="absolute inset-0" />
              </Parallax>
            </div>
            <div aria-hidden className="scrim-hero absolute inset-0" />
          </div>
          <div className="move-words wrap relative flex min-h-[100svh] flex-col justify-end gap-6 pb-10 pt-24 lg:gap-7 lg:pb-14">
            <div data-hero-fade>
              <Breadcrumbs
                items={[
                  { name: "Destinations", href: "/destinations/" },
                  { name: d.city, href: `/destinations/${d.slug}/` },
                ]}
              />
            </div>
            <div data-hero-fade>
              <Meridian lead end className="max-w-md">
                Destination {d.number} · {d.coordinates}
              </Meridian>
            </div>
            <h1 className="t-display-hero">
              <span className="hero-line">
                <span data-hero-line><span data-move={`name:${d.slug}`} className="inline-block">{d.city}</span></span>
              </span>
            </h1>
            <div data-hero-fade className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
              <p className="max-w-xl font-[family-name:var(--font-display)] text-[clamp(1.35rem,2.2vw,1.9rem)] font-extralight italic leading-snug text-ivory/90">{d.headline}</p>
              <div className="flex flex-wrap items-center gap-4 justify-self-start">
                <a href="#intro" className="link-arrow text-ivory">
                  Read on <Icon name="arrowDown" size={16} />
                </a>
              </div>
            </div>
          </div>
        </section>
      </HeroEntrance>

      {/* ── Editorial introduction ───────────────────────────── */}
      <section id="intro" className="surface-paper section">
        <div className="wrap grid gap-14 lg:grid-cols-[0.7fr_1.3fr] lg:gap-24">
          <Reveal as="dl" className="grid content-start gap-6 self-start border-t border-ink/80 pt-6 lg:sticky lg:top-28">
            <div data-reveal-item><Fact label="Region" value={d.region} /></div>
            <div data-reveal-item><Fact label="Coordinates" value={<span className="tnum">{d.coordinates}</span>} /></div>
            <div data-reveal-item><Fact label="Journeys" value={trips.map((t) => `${t.name.split(": ")[1] ?? t.name} · ${t.days}d`).join("  /  ")} /></div>
            {leavesFrom.length ? <div data-reveal-item><Fact label="Tours leave from" value={leavesFrom.map(originName).join(", ")} /></div> : null}
          </Reveal>
          <Reveal className="grid gap-7">
            {d.overview.map((p, i) => (
              <p
                key={p}
                data-reveal-item
                className={i === 0 ? "font-[family-name:var(--font-display)] text-[clamp(1.5rem,2.5vw,2.2rem)] font-normal leading-[1.22]" : "measure text-[1.125rem] leading-relaxed text-ink-muted"}
              >
                {p}
              </p>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── Photographs ──────────────────────────────────────── */}
      <section className="surface-paper pb-16 lg:pb-28" aria-label={`${d.city} in photographs`}>
        <div className="wrap grid gap-5 md:grid-cols-12 md:gap-8">
          {media.heroPortrait ? (
            <div className="oxd-card md:col-span-5">
              <MaskReveal className="oxd-card__media photo-zoom aspect-[3/4] w-full">
                <Scene destination={d} orientation="portrait" sizes="(min-width:768px) 40vw, 100vw" className="absolute inset-0" />
              </MaskReveal>
            </div>
          ) : null}
          <div className="grid content-start gap-5 md:col-span-7 md:gap-8">
            <div className="oxd-card">
              <MaskReveal className="oxd-card__media photo-zoom aspect-[16/10] w-full">
                <Scene destination={d} sizes="(min-width:768px) 58vw, 100vw" className="absolute inset-0" />
              </MaskReveal>
            </div>
            {media.credit ? (
              <p className="t-meta text-ink-muted">
                Photography · {media.credit.source}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* ── Ways to go ───────────────────────────────────────── */}
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="ways-h">
        <div className="wrap grid gap-12">
          <Reveal className="grid gap-5">
            <p data-reveal-item className="t-meta text-brass">{d.city} · {trips.length} {trips.length === 1 ? "trip" : "trips"}</p>
            <h2 data-reveal-item id="ways-h" className="t-display-m">
              Ways to <em className="font-normal italic">go.</em>
            </h2>
          </Reveal>
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {trips.map((t) => (
              <li key={t.slug}>
                <TripCard trip={t} />
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
            <Icon name="lock" size={15} className="text-brass" /> Full timings, stays and every date open on each trip page after saving your details once.
          </p>
        </div>
      </section>

      {stories.length ? (
        <section className="surface-paper section border-t border-paper-line">
          <div className="wrap grid gap-12">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="grid gap-5">
                <p className="t-meta text-brass">Stories</p>
                <h2 className="t-display-m">Read before <em className="font-normal italic">you go.</em></h2>
              </div>
              <Link href="/stories/" className="link-arrow">
                All stories <Icon name="arrow" size={16} />
              </Link>
            </div>
            <div className="grid gap-12 md:grid-cols-2">
              {stories.map((s) => (
                <StoryCard key={s.slug} story={s} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Enquiry ──────────────────────────────────────────── */}
      <section className="surface-paper bg-paper-100/50 section border-t border-paper-line" aria-labelledby="dest-enquire-h">
        <div className="wrap grid items-start gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-24">
          <Reveal className="grid gap-6">
            <p data-reveal-item className="t-meta text-crimson">Interested in {d.city}?</p>
            <h2 data-reveal-item id="dest-enquire-h" className="t-display-l text-ink">
              Ask us <em className="font-normal italic text-crimson">anything.</em>
            </h2>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-soft">
              Dates, pace, who it suits, what to pack. Someone who knows the place will write back, usually within a day.
            </p>
          </Reveal>
          <div className="oxd-card">
            <div className="oxd-card__surface border border-paper-line/50 p-5 sm:p-7">
              <EnquiryForm tone="paper" id="dest-enquiry" defaultInterest={d.slug} trips={enquiryTrips()} places={enquiryPlaces()} />
            </div>
          </div>
        </div>
      </section>

      {/* ── Next destination ─────────────────────────────────── */}
      <Link href={`/destinations/${next.slug}/`} className="surface-night group relative block isolate overflow-hidden border-t border-night-line">
        <Scene destination={next} sizes="100vw" decorative className="absolute inset-0 -z-20 opacity-70" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-night-900/55" />
        <div className="wrap grid min-h-[44svh] content-center gap-4 py-20">
          <p className="t-meta text-champagne">Next · Destination {next.number}</p>
          <p className="t-display-l flex items-center gap-6">
            {next.city} <Icon name="arrow" size={40} className="transition-transform duration-slow group-hover:translate-x-3" />
          </p>
        </div>
      </Link>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: d.city,
          description: d.headline,
          url: absoluteUrl(`/destinations/${d.slug}/`),
          address: { "@type": "PostalAddress", addressRegion: d.region, addressCountry: "IN" },
          geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lon },
        }}
      />
    </div>
  );
}
