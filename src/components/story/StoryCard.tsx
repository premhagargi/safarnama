import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import type { Story } from "@/data/types";

export function StoryCard({ story, lead = false }: { story: Story; lead?: boolean }) {
  const dest = getDestination(story.destination);
  return (
    <article className={lead ? "md:col-span-2" : undefined}>
      <Link
        href={`/stories/${story.slug}/`}
        className={`oxd-card oxd-card--interactive photo-zoom group grid h-full gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-4 ${
          lead ? "md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-7" : "content-start"
        }`}
      >
        <div data-move={`photo:${story.slug}`} className={`oxd-card__media relative w-full ${lead ? "aspect-[4/3]" : "aspect-[3/2]"}`}>
          <Scene destination={dest} sizes="(min-width:768px) 33vw, 100vw" decorative className="absolute inset-0 h-full w-full" />
        </div>
        <div className={`grid gap-2.5 px-2 pb-2 pt-1 ${lead ? "md:py-4 md:pr-4 md:pl-0" : ""}`}>
          <p className="t-meta text-brass">
            {dest.city} · {story.readMinutes} min read
          </p>
          <h3 className={`${lead ? "t-heading-l" : "t-heading-m"} transition-colors group-hover:text-crimson`}>
            {story.title}
          </h3>
          <p className="measure text-[0.9375rem] text-ink-muted">{story.dek}</p>
        </div>
      </Link>
    </article>
  );
}
