import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import type { Story } from "@/data/types";

export function StoryCard({ story, lead = false }: { story: Story; lead?: boolean }) {
  const dest = getDestination(story.destination);
  return (
    <article
      className={`oxd-card oxd-card--interactive photo-zoom group relative grid gap-3 ${
        lead ? "md:col-span-2 md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-7" : "content-start"
      }`}
    >
      <Scene
        destination={dest}
        sizes="(min-width:768px) 33vw, 100vw"
        decorative
        className={`oxd-card__media w-full ${lead ? "aspect-[4/3]" : "aspect-[3/2]"}`}
      />
      <div className={`grid gap-2.5 px-2 pb-2 pt-1 ${lead ? "md:py-4 md:pr-4 md:pl-0" : ""}`}>
        <p className="t-meta text-brass">
          {dest.city} · {story.readMinutes} min read
        </p>
        <h3 className={lead ? "t-heading-l" : "t-heading-m"}>
          <Link href={`/stories/${story.slug}/`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {story.title}
          </Link>
        </h3>
        <p className="measure text-[0.9375rem] text-ink-muted">{story.dek}</p>
      </div>
    </article>
  );
}
