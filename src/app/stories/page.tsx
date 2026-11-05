import { PageHero } from "@/components/layout/PageHero";
import { StoryCard } from "@/components/story/StoryCard";
import { STORIES } from "@/data/stories";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Stories — travel writing from South India",
  description: "Reported stories and photo essays from the places ONEX travels to. Each one tied to a trip you can take.",
  path: "/stories/",
});

export default function StoriesPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Journal", href: "/stories/" }]}
        label="The Journal"
        title={
          <>
            Reported, <em className="font-normal italic text-champagne">not sponsored.</em>
          </>
        }
        intro="A magazine, not a blog: long reads and photo essays from the places we go. Every story ends with the trip that goes there."
      />
      <section className="surface-paper section">
        <div className="wrap grid gap-12 md:grid-cols-2 md:gap-x-10 md:gap-y-16">
          {STORIES.map((s, i) => (
            <StoryCard key={s.slug} story={s} lead={i === 0} />
          ))}
        </div>
      </section>
    </>
  );
}
