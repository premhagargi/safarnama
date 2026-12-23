import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { rupees } from "~/lib/money";
import type { Offer } from "~/lib/trips";
import { From, FromText } from "~/morph/source";
import { useFrame } from "~/theme/frame";
import { color, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { offerWords } from "../OfferWords";
import { openTrip } from "../openTrip";
import { LIP, PageLip, TopShade, TripPhoto } from "../TripPhoto";

/**
 * The trip that costs the least leave from this city, in the very frame its own
 * page opens with. Tap it and the photo doesn't move at all: the page grows
 * out from under it.
 */
export function LeadTrip({ offer, cityName }: { offer: Offer; cityName: string }) {
  const { width, hero } = useFrame();
  const { top } = useSafeAreaInsets();
  const { trip } = offer;
  const words = offerWords(trip, offer);
  const source = `lead:${trip.slug}`;
  const photo = trip.photos[0];
  if (!photo) return null;
  return (
    <Press
      onPress={() => openTrip(trip.slug, source, offer.departure.id)}
      give={1}
      accessibilityLabel={`Fewest days of leave from ${cityName}: ${words.place}, ${words.dates}, ${words.leave}, ${rupees(offer.price)} per person`}
      style={{ width, height: hero, backgroundColor: trip.tone }}
    >
      <From source={source} part="photo" look={{ radius: 0, soft: true }} style={StyleSheet.absoluteFill}>
        <TripPhoto photo={photo} tone={trip.tone} width={width} soft />
        <TopShade height={top + 76} />
        <PageLip />
      </From>
      <View style={styles.words}>
        <Txt as="label" tone="creamDim" numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.over}>
          Fewest days of leave from {cityName}
        </Txt>
        <FromText source={source} part="place" as="place" ink={color.cream}>
          {words.place}
        </FromText>
        <View style={styles.foot}>
          <View style={styles.when}>
            <FromText source={source} part="dates" as="strong" ink={color.cream}>
              {words.dates}
            </FromText>
            <View style={styles.leave}>
              <FromText source={source} part="leave" as="body" ink={color.cream}>
                {words.leave}
              </FromText>
              <Txt tone="cream">{words.over}</Txt>
            </View>
          </View>
          <View style={styles.cost}>
            <FromText source={source} part="price" as="heading" ink={color.cream} style={styles.right}>
              {rupees(offer.price)}
            </FromText>
            <Txt as="small" tone="creamDim">
              per person
            </Txt>
          </View>
        </View>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  /** The highest line on the photo, where the blur is only starting. */
  over: { textShadowColor: "rgba(20, 18, 24, 0.6)", textShadowRadius: 8 },
  words: { position: "absolute", left: space.gutter, right: space.gutter, bottom: LIP + space.m },
  foot: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: space.m, marginTop: space.xs },
  when: { flexShrink: 1 },
  leave: { flexDirection: "row", flexWrap: "wrap", columnGap: 5 },
  cost: { alignItems: "flex-end" },
  right: { alignSelf: "flex-end" },
});
