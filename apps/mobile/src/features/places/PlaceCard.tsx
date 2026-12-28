import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import type { Destination } from "@/data/types";
import type { CatalogueTrip } from "~/lib/trips";
import { From, FromText, lift } from "~/morph/source";
import { color, face, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { Frame } from "../site/kit";
import { TripPhoto } from "../TripPhoto";

/** A place's photo keeps this shape on its card and at the top of its page. */
export const PLACE_SHAPE = 1.08;

let last = 0;

/** A place we go to: its number, its name, one line, and how many trips leave for it. */
export function PlaceCard({ place, trips, list, width }: { place: Destination; trips: CatalogueTrip[]; list: string; width: number }) {
  const source = `${list}:place:${place.slug}`;
  const inside = width - 14;
  const trip = trips[0];
  const photo = trip?.photos[0];
  const open = () => {
    if (Date.now() - last < 500) return;
    last = Date.now();
    lift(source);
    router.push({ pathname: "/place/[slug]", params: { slug: place.slug } });
  };
  return (
    <Press onPress={open} give={0.985} accessibilityLabel={`Destination ${place.number}, ${place.city}, ${place.region}. ${place.headline} ${trips.length} ${trips.length === 1 ? "trip" : "trips"}`} style={{ width, gap: space.l }}>
      <Frame>
        <From source={source} part="photo" look={{ radius: 20, soft: false }} style={[styles.photo, { width: inside, height: inside / PLACE_SHAPE, backgroundColor: trip?.tone ?? place.accent }]}>
          {photo && trip ? <TripPhoto photo={photo} tone={trip.tone} width={inside} /> : null}
        </From>
      </Frame>
      <View style={styles.words}>
        <Txt maxFontSizeMultiplier={1.2} style={styles.number}>
          {place.number}
        </Txt>
        <FromText source={source} part="place" as="display" ink={color.ink}>
          {place.city}
        </FromText>
        <Txt as="small" tone="muted">
          {place.region}
        </Txt>
        <Txt tone="soft">{place.headline}</Txt>
        <View style={styles.go}>
          <Txt as="strong">
            {trips.length} {trips.length === 1 ? "trip" : "trips"}
          </Txt>
          <Icon name="arrowRight" size={18} />
        </View>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: 20, overflow: "hidden" },
  words: { gap: space.xs, paddingHorizontal: space.xs },
  number: { fontFamily: face.light, fontSize: 40, lineHeight: 44, color: color.action, letterSpacing: 1 },
  go: { flexDirection: "row", alignItems: "center", gap: space.s, minHeight: 36 },
});
