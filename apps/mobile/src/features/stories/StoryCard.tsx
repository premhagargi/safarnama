import { router } from "expo-router";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { destinationName } from "@/data/destinations";
import type { Story } from "@/data/types";
import { useCatalogue } from "~/lib/catalogue";
import { From, lift } from "~/morph/source";
import { color, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { TripPhoto } from "../TripPhoto";
import { Frame, Kicker } from "../site/kit";

/** A story's photo is three wide by two tall on its card and on its page, so one grows into the other. */
export const STORY_SHAPE = 3 / 2;

let last = 0;

export function StoryCard({ story, list, width: given }: { story: Story; list: string; width?: number }) {
  const { width: screen } = useWindowDimensions();
  const { data } = useCatalogue();
  const width = given ?? screen - space.gutter * 2;
  const trip = data?.trips.find((t) => t.destination === story.destination);
  const photo = trip?.photos[0];
  const source = `${list}:story:${story.slug}`;
  const inside = width - 14;
  const open = () => {
    if (Date.now() - last < 500) return;
    last = Date.now();
    lift(source);
    router.push({ pathname: "/story/[slug]", params: { slug: story.slug } });
  };
  return (
    <Frame style={{ width }}>
      <Press onPress={open} give={0.985} accessibilityLabel={`${story.title}. ${story.dek} ${story.readMinutes} minute read`} style={styles.card}>
        <From source={source} part="photo" look={{ radius: 20 }} style={[styles.photo, { width: inside, height: inside / STORY_SHAPE, backgroundColor: trip?.tone ?? "#d8c7b2" }]}>
          {photo && trip ? <TripPhoto photo={photo} tone={trip.tone} width={inside} /> : null}
        </From>
        <View style={styles.words}>
          <Kicker>{`${destinationName(story.destination)} · ${story.readMinutes} min read`}</Kicker>
          <Txt as="heading">{story.title}</Txt>
          <Txt as="small" tone="muted">
            {story.dek}
          </Txt>
        </View>
      </Press>
    </Frame>
  );
}

const styles = StyleSheet.create({ card: { gap: space.m }, photo: { borderRadius: 20, overflow: "hidden", backgroundColor: color.sunk }, words: { paddingHorizontal: space.m, paddingBottom: space.m, gap: space.s } });
