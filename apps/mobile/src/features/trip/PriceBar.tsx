import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { rupees } from "~/lib/money";
import { PHONE } from "~/lib/site";
import type { CatalogueTrip, OpenDate, OriginCity } from "~/lib/trips";
import { between } from "~/morph/math";
import { Arrive, ToText, useMorph } from "~/morph/target";
import { color, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Txt } from "~/ui/Txt";
import { call } from "~/lib/call";

/** Always in reach: what it costs, and the one next step. The price lands here from the card. */
export function PriceBar({ trip, date, city }: { trip: CatalogueTrip; date: OpenDate | undefined; city: OriginCity }) {
  const { bottom } = useSafeAreaInsets();
  const { t } = useMorph();
  const ground = useAnimatedStyle(() => ({ opacity: between(t.get(), 0.4, 0.7) }));
  const open = date && !date.full;
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, space.m) }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} />
      {open ? (
        <>
          <View style={styles.cost} accessible accessibilityLabel={`${rupees(date.price)} per person`}>
            <ToText part="price" as="title" ink={color.ink} fixed during={[0.2, 0.64]}>
              {rupees(date.price)}
            </ToText>
            <Arrive rise={0}>
              <Txt as="small" tone="muted">
                per person
              </Txt>
            </Arrive>
          </View>
          <Arrive>
            <Button label="Choose seats" onPress={() => router.push({ pathname: "/seats/[slug]", params: { slug: trip.slug, dep: date.departure.id, from: city } })} />
          </Arrive>
        </>
      ) : (
        <Arrive style={styles.wide}>
          <Button label="Ask about the next dates" kind="quiet" hint={`Calls ${PHONE.display}`} onPress={() => void call()} />
        </Arrive>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.l, paddingHorizontal: space.gutter, paddingTop: space.m },
  ground: { backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  cost: { flexShrink: 1 },
  wide: { flex: 1 },
});
