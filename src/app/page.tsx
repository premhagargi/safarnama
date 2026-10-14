import Link from "next/link";
import { HomeHero } from "@/components/home/Hero";
import { TwoDoors } from "@/components/home/TwoDoors";
import { Loop } from "@/components/home/Loop";
import { LeavingSoon } from "@/components/home/OriginAware";
import { ExperienceSpread } from "@/components/home/ExperienceSpread";
import { CardSpec } from "@/components/home/CardSpec";
import { Honesty } from "@/components/home/Honesty";
import { Community } from "@/components/home/Community";
import { FirstWord } from "@/components/forms/FirstWord";
import { StoryCard } from "@/components/story/StoryCard";
import { SectionHead } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { STORIES } from "@/data/stories";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: `${SITE.name} — Tours and Vacations from Bengaluru and Karnataka`,
  description:
    "Premium guided Tours and stay-led Vacations from Bengaluru, Mysuru, Hubballi, Belagavi and Mangaluru. Fixed dates, a Host on the ground, and a numbered Destination Card from every trip.",
  path: "/",
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <TwoDoors />
      <Loop />
      <section className="surface-paper section" aria-label="Leaving soon">
        <div className="wrap">
          <LeavingSoon />
        </div>
      </section>
      <ExperienceSpread />
      <CardSpec />
      <Honesty />
      <section className="surface-paper section border-t border-paper-line" aria-labelledby="stories-title">
        <div className="wrap grid gap-14">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHead
              id="stories-title"
              label="Stories"
              title={
                <>
                  Reported, <em className="font-normal italic">not sponsored.</em>
                </>
              }
            />
            <Link href="/stories/" className="link-arrow">
              All stories <Icon name="arrow" size={16} />
            </Link>
          </div>
          <div className="grid gap-12 md:grid-cols-2 md:gap-x-10 md:gap-y-16">
            {STORIES.map((s, i) => (
              <StoryCard key={s.slug} story={s} lead={i === 0} />
            ))}
          </div>
        </div>
      </section>
      <Community />
      <FirstWord />
    </>
  );
}
