import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { getDestination } from "@/data/destinations";
import type { Story } from "@/data/types";

export function StoryCard({ story, lead = false }: { story: Story; lead?: boolean }) {
  const dest = getDestination(story.destination);
  return (
    <article className={`zoom-on-hover group relative grid gap-5 ${lead ? "md:col-span-2 md:grid-cols-[1.1fr_0.9fr] md:items-end md:gap-10" : ""}`}>
      <Scene
        destination={dest}
        idSuffix={`story-${story.slug}`}
        scale={lead ? 1 : 1.15}
        decorative
        className={`frame w-full ${lead ? "aspect-[4/3]" : "aspect-[3/2]"}`}
      />
      <div className="grid gap-3">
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
