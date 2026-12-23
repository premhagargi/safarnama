import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Scene } from "@/components/art/Scene";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { TripCard } from "@/components/trip/TripCard";
import { StoryReadProgress } from "@/components/story/StoryReadProgress";
import { Meridian, Placeholder } from "@/components/ui/primitives";
import { getDestination } from "@/data/destinations";
import { STORIES } from "@/data/stories";
import { getTrip } from "@/data/queries";
import { articleLd, ogCard, pageMetadata } from "@/lib/seo";
import { HeroEntrance } from "@/components/layout/HeroEntrance";

export const dynamicParams = false;
export function generateStaticParams() {
  return STORIES.map((s) => ({ slug: s.slug }));
}
const find = (s: string) => STORIES.find((x) => x.slug === s);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = find((await params).slug);
  if (!s) return {};
  const meta = pageMetadata({
    title: s.title,
    description: s.dek,
    path: `/stories/${s.slug}/`,
    type: "article",
    image: ogCard(`/stories/${s.slug}/`),
    imageAlt: `${s.title}, a story from One X Destiny`,
  });
  // Draft stories have illustrative scenes and quotes, so they stay out of search until real reporting replaces them.
  return s.provisional ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const s = find((await params).slug);
  if (!s) notFound();
  const dest = getDestination(s.destination);
  const trip = s.relatedTrip ? getTrip(s.relatedTrip) : null;
  const date = new Date(`${s.published}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <article className="relative">
      <StoryReadProgress />
      <HeroEntrance pageKey={`story-${s.slug}`}>
        <header className="surface-night relative isolate overflow-hidden">
          <div data-hero-bg data-move={`photo:${s.slug}`} className="move-stand-in absolute inset-0 -z-10">
            <Scene destination={dest} priority decorative className="absolute inset-0" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_10_8/0.35),rgb(11_10_8/0.2)_30%,#0b0a08_85%)]" />
          </div>
          <div className="move-words wrap grid min-h-[70svh] content-end gap-6 pb-14 pt-24 lg:pb-20">
            <div data-hero-fade>
              <Breadcrumbs
                items={[
                  { name: "Stories", href: "/stories/" },
                  { name: s.title, href: `/stories/${s.slug}/` },
                ]}
              />
            </div>
            <div data-hero-fade>
              <Meridian lead end className="max-w-sm">
                {dest.city} · {s.readMinutes} min read
              </Meridian>
            </div>
            <h1 className="t-display-l max-w-4xl">
              <span className="hero-line">
                <span data-hero-line>{s.title}</span>
              </span>
            </h1>
            <p data-hero-fade className="t-body-l measure text-ivory/85">{s.dek}</p>
            <p data-hero-fade className="t-meta flex flex-wrap items-center gap-3 text-ivory-muted">
              <span>{s.author}</span>
              <span aria-hidden>·</span>
              <time dateTime={s.published}>{date}</time>
              <Placeholder show={s.provisional} label="Sample story" />
            </p>
          </div>
        </header>
      </HeroEntrance>
      <div className="surface-paper section">
        <div className="wrap grid gap-16 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-20">
          <div className="prose-onex mx-auto w-full max-w-[680px]">
            {s.body.map((b, i) =>
              b.type === "h2" ? (
                <h2 key={i}>{b.text}</h2>
              ) : b.type === "quote" ? (
                <blockquote key={i}>{b.text}</blockquote>
              ) : (
                <p key={i}>{b.text}</p>
              )
            )}
          </div>
          {trip ? (
            <aside aria-label="The trip in this story" className="grid content-start gap-4 lg:sticky lg:top-28 lg:self-start">
              <p className="t-meta text-brass">The trip in this story</p>
              <TripCard trip={trip} />
            </aside>
          ) : null}
        </div>
      </div>
      <JsonLd data={articleLd(s)} />
    </article>
  );
}
