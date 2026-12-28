import { router, useLocalSearchParams } from "expo-router";
import { Share, StyleSheet, View, useWindowDimensions } from "react-native";
import { destinationName } from "@/data/destinations";
import { STORIES } from "@/data/stories";
import type { Story } from "@/data/types";
import { Kicker, Section } from "~/features/site/kit";
import { Unfold } from "~/features/site/Unfold";
import { STORY_SHAPE, StoryCard } from "~/features/stories/StoryCard";
import { TripCard } from "~/features/TripCard";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { sitePage } from "~/lib/site";
import { nextOffer } from "~/lib/trips";
import { MorphScreen } from "~/morph/target";
import { color, face, space } from "~/theme/tokens";
import { Button, RoundButton } from "~/ui/Button";
import { Notice } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function StoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const story = STORIES.find((s) => s.slug === slug);
  return (
    <MorphScreen>
      {story ? (
        <StoryPage story={story} />
      ) : (
        <Notice title="That story isn’t here." text="It may have been renamed. The others are." style={styles.missing}>
          <Button label="All stories" onPress={() => router.replace("/stories")} />
        </Notice>
      )}
    </MorphScreen>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

function StoryPage({ story }: { story: Story }) {
  const { width } = useWindowDimensions();
  const { data } = useCatalogue();
  const live = useLive();
  const city = useCity();
  const cover = data?.trips.find((t) => t.destination === story.destination);
  const related = data?.trips.find((t) => t.slug === story.relatedTrip);
  const offer = related ? nextOffer(related, city, live) : null;
  const more = STORIES.filter((s) => s.slug !== story.slug);
  const share = () => {
    const url = sitePage(`stories/${story.slug}`);
    void Share.share({ message: `${story.title}\n${url}` }).catch(() => {});
  };
  return (
    <Unfold trip={cover} shape={STORY_SHAPE} title={story.title} right={<RoundButton icon="upload" label="Share this story" onPress={share} />}>
      <View style={styles.head}>
        <Kicker>{`${destinationName(story.destination)} · ${story.readMinutes} min read`}</Kicker>
        <Txt as="headline" accessibilityRole="header">
          {story.title}
        </Txt>
        <Txt style={styles.dek}>{story.dek}</Txt>
        <Txt as="small" tone="muted">
          {story.author} · {day(story.published)}
          {story.provisional ? " · Sample story" : ""}
        </Txt>
      </View>
      <View style={styles.body}>
        {story.body.map((b, i) =>
          b.type === "h2" ? (
            <Txt key={i} as="title" accessibilityRole="header" style={styles.h2}>
              {b.text}
            </Txt>
          ) : b.type === "quote" ? (
            <Txt key={i} style={styles.quote}>
              “{b.text}”
            </Txt>
          ) : (
            <Txt key={i} style={styles.p}>
              {b.text}
            </Txt>
          )
        )}
      </View>
      {offer ? (
        <Section kicker="The trip in this story" lead="Go and" rest="see it.">
          <TripCard offer={offer} live={live} list={`story-${story.slug}`} width={Math.min(width - space.gutter * 2, 420)} />
        </Section>
      ) : null}
      <Section lead="Read" rest="another." quiet>
        {more.slice(0, 2).map((s) => (
          <StoryCard key={s.slug} story={s} list={`more-${story.slug}`} />
        ))}
      </Section>
    </Unfold>
  );
}

const styles = StyleSheet.create({
  missing: { marginTop: 120 },
  head: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.m },
  dek: { fontSize: 19, lineHeight: 28, color: color.inkSoft },
  body: { paddingHorizontal: space.gutter, paddingVertical: space.xl, gap: space.gutter },
  p: { fontSize: 17, lineHeight: 28, color: color.inkSoft },
  h2: { marginTop: space.m },
  quote: { fontFamily: face.light, fontSize: 26, lineHeight: 34, letterSpacing: -0.4, color: color.action, paddingVertical: space.m },
});
