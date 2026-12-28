import { StyleSheet, View } from "react-native";
import { rupees } from "~/lib/money";
import type { Offer, OriginCity } from "~/lib/trips";
import { From, FromText } from "~/morph/source";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { offerWords } from "./OfferWords";
import { openTrip } from "./openTrip";
import { SaveButton } from "./SaveButton";
import { TripPhoto } from "./TripPhoto";

export const THUMB = 84;

/** One trip in a list. Its photo is the trip page's photo, only smaller. `list` keeps two lists apart. */
export function TripRow({ offer, list }: { offer: Offer & { city?: OriginCity }; list: string }) {
  const { ratio } = useFrame();
  const { trip } = offer;
  const words = offerWords(trip, offer);
  const source = `${list}:${trip.slug}`;
  const photo = trip.photos[0];
  if (!photo) return null;
  return (
    <View style={styles.row}>
      <Press
        onPress={() => openTrip(trip.slug, source, offer.departure.id, offer.city)}
        give={0.985}
        accessibilityLabel={`${words.place}, ${words.dates}, ${words.leave}, ${rupees(offer.price)} per person`}
        style={styles.main}
      >
        <From source={source} part="photo" look={{ radius: radius.photo }} style={[styles.thumb, { width: THUMB, height: THUMB / ratio }]}>
          <TripPhoto photo={photo} tone={trip.tone} />
        </From>
        <View style={styles.words}>
          <FromText source={source} part="place" as="row" ink={color.ink}>
            {words.place}
          </FromText>
          <FromText source={source} part="dates" as="small" ink={color.inkMuted}>
            {words.dates}
          </FromText>
          <FromText source={source} part="leave" as="small" ink={color.inkMuted}>
            {words.leave}
          </FromText>
          <FromText source={source} part="price" as="strong" ink={color.ink} style={styles.price}>
            {rupees(offer.price)}
          </FromText>
        </View>
      </Press>
      <SaveButton slug={trip.slug} place={words.place} on="row" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s, paddingLeft: space.gutter, paddingRight: space.m, paddingVertical: 10 },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.l },
  thumb: { borderRadius: radius.photo, overflow: "hidden" },
  words: { flex: 1, gap: 1 },
  price: { marginTop: space.xs },
});
