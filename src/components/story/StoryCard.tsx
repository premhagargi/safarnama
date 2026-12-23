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
        className={`group grid h-full gap-4 rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson focus-visible:ring-offset-4 ${
          lead ? "md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-7" : "content-start"
        }`}
      >
        <Scene
          destination={dest}
          sizes="(min-width:768px) 33vw, 100vw"
          decorative
          className={`relative w-full overflow-hidden rounded-[22px] bg-paper-100 ${lead ? "aspect-[4/3]" : "aspect-[3/2]"}`}
        />
        <div className={`grid gap-1.5 ${lead ? "md:py-4 md:pr-4 md:pl-0" : ""}`}>
          <p className="text-[0.9375rem] text-ink-muted">
            {dest.city}, {story.readMinutes} min read
          </p>
          <h3 className={`${lead ? "t-heading-l" : "text-[1.375rem] font-semibold leading-tight tracking-[-0.025em]"} transition-colors group-hover:text-crimson`}>
            {story.title}
          </h3>
          <p className="measure text-base leading-normal text-ink-soft">{story.dek}</p>
        </div>
      </Link>
    </article>
  );
}
