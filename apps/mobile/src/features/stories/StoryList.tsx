import { STORIES } from "@/data/stories";
import { space } from "~/theme/tokens";
import { Rise } from "../site/scroll";
import { PageHead, SitePage } from "../site/SitePage";
import { StoryCard } from "./StoryCard";

export function StoryList({ inBar = false }: { inBar?: boolean }) {
  return (
    <SitePage title="Stories" inBar={inBar} hero={<PageHead kicker="Stories" lead="Reported," rest="not sponsored." intro="A magazine, not a blog: long reads from the places we go. Every story ends with the trip that goes there." />}>
      {STORIES.map((s) => (
        <Rise key={s.slug} style={{ paddingHorizontal: space.gutter, paddingBottom: space.xl }}>
          <StoryCard story={s} list={inBar ? "bar" : "list"} />
        </Rise>
      ))}
    </SitePage>
  );
}
