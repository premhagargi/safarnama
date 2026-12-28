import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import type { Destination } from "@/data/types";
import { haptic } from "~/lib/haptics";
import type { CatalogueTrip } from "~/lib/trips";
import { FADE } from "~/theme/motion";
import { color, face, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { LinearGradient } from "expo-linear-gradient";
import { TripPhoto } from "../TripPhoto";

const WIDE = 292;
const TALL = Math.round((WIDE * 88) / 63);
const TURN = { mass: 1, stiffness: 90, damping: 15 };

/** The numbered card a guest is handed on the last night. A tap turns it over in the hand. */
export function CardTurn({ place, trip, tripName, dates, from }: { place: Pick<Destination, "number" | "city" | "coordinates">; trip?: CatalogueTrip; tripName: string; dates: string; from: string }) {
  const calm = useReducedMotion();
  const [back, setBack] = useState(false);
  const turn = useSharedValue(0);
  const flip = () => {
    haptic.tick();
    turn.set(calm ? withTiming(back ? 0 : 180, FADE) : withSpring(back ? 0 : 180, TURN));
    setBack(!back);
  };
  // Each side is hidden past its edge by hand: the phone's own hidden backs are not the same on every Android.
  const front = useAnimatedStyle(() => ({ opacity: turn.get() < 90 ? 1 : 0, transform: [{ perspective: 1100 }, { rotateY: `${turn.get()}deg` }, { rotateZ: `${-2 + turn.get() / 90}deg` }] }));
  const reverse = useAnimatedStyle(() => ({ opacity: turn.get() < 90 ? 0 : 1, transform: [{ perspective: 1100 }, { rotateY: `${turn.get() + 180}deg` }, { rotateZ: `${2 - turn.get() / 90}deg` }] }));
  const photo = trip?.photos[0];
  return (
    <View style={styles.hold}>
      <Press onPress={flip} give={0.98} accessibilityLabel={back ? `Back of the Destination ${place.number} card: your name, dates and serial, signed by your host. Turn it over` : `Front of the Destination ${place.number} card, ${place.city}. Turn it over`} style={{ width: WIDE, height: TALL }}>
        <Animated.View style={[styles.card, styles.front, front]}>
          {photo && trip ? <TripPhoto photo={photo} tone={trip.tone} width={WIDE} /> : null}
          <LinearGradient colors={["rgba(11,10,8,0.65)", "rgba(11,10,8,0)", "rgba(11,10,8,0)", "rgba(11,10,8,0.92)"]} locations={[0, 0.24, 0.5, 0.84]} style={StyleSheet.absoluteFill} />
          <View style={styles.top}>
            <Txt as="tab" tone="cream" maxFontSizeMultiplier={1} style={styles.spaced}>
              ONE X DESTINY
            </Txt>
            <View>
              <Txt as="tab" maxFontSizeMultiplier={1} style={[styles.spaced, styles.blush, styles.right]}>
                DESTINATION
              </Txt>
              <Txt maxFontSizeMultiplier={1} style={styles.number}>
                {place.number}
              </Txt>
            </View>
          </View>
          <View style={styles.bottom}>
            <Txt maxFontSizeMultiplier={1} numberOfLines={2} style={styles.city}>
              {place.city}
            </Txt>
            <Txt as="label" tone="creamDim" maxFontSizeMultiplier={1}>
              {tripName}
            </Txt>
            <View style={styles.meridian}>
              <View style={styles.meridianLine} />
              <Txt as="tab" maxFontSizeMultiplier={1} style={styles.blush}>
                {place.coordinates}
              </Txt>
              <View style={[styles.meridianLine, { flex: 0, width: 16 }]} />
            </View>
          </View>
        </Animated.View>
        <Animated.View style={[styles.card, styles.back, reverse]}>
          <View style={styles.between}>
            <Txt as="tab" maxFontSizeMultiplier={1} style={styles.spaced}>
              ONE X DESTINY · MEMBER
            </Txt>
            <Txt as="tab" tone="action" maxFontSizeMultiplier={1}>
              {place.number}
            </Txt>
          </View>
          <View style={styles.who}>
            <Txt maxFontSizeMultiplier={1} style={styles.name}>
              Your name
            </Txt>
            <Txt as="label" tone="action" maxFontSizeMultiplier={1}>
              OXD-000000
            </Txt>
          </View>
          <View>
            {(
              [
                ["Dates", dates],
                ["From", from],
                ["Serial", `${place.number} / 0001`],
              ] as const
            ).map(([k, v]) => (
              <View key={k} style={[styles.between, styles.fact]}>
                <Txt as="small" tone="muted" maxFontSizeMultiplier={1}>
                  {k}
                </Txt>
                <Txt as="smallStrong" maxFontSizeMultiplier={1}>
                  {v}
                </Txt>
              </View>
            ))}
          </View>
          <View style={styles.sign}>
            <View style={styles.signed}>
              <Svg width={96} height={30} viewBox="0 0 96 30">
                <Path d="M3 22c7-15 12-19 13-14 1 6-8 17-3 14 6-4 9-13 12-12 3 2-4 11 0 11 5 0 7-9 11-9 3 0-1 8 2 8 5 0 10-13 15-17 2-1 1 4-3 11-2 5 6-3 10-3 3 0 0 5 4 5 7 0 14-6 28-8" fill="none" stroke={color.ink} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
              <Txt as="tab" tone="muted" maxFontSizeMultiplier={1} style={styles.signLine}>
                Signed by your host
              </Txt>
            </View>
            <View style={styles.stamp}>
              <Txt as="tab" tone="action" maxFontSizeMultiplier={1} style={styles.stampWords}>
                Return{"\n"}stamp
              </Txt>
            </View>
          </View>
        </Animated.View>
      </Press>
      <View style={styles.hint} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name="refresh" size={16} color={color.inkMuted} />
        <Txt as="small" tone="muted">
          Tap the card to turn it over
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hold: { alignItems: "center", gap: space.xl },
  card: { position: "absolute", top: 0, left: 0, width: WIDE, height: TALL, borderRadius: 18, overflow: "hidden" },
  front: { backgroundColor: color.ink, justifyContent: "space-between", padding: space.l },
  back: { backgroundColor: "#fffaf2", borderWidth: 1, borderColor: color.paperLine, justifyContent: "space-between", padding: space.gutter },
  top: { flexDirection: "row", justifyContent: "space-between" },
  spaced: { letterSpacing: 1.2, fontSize: 10.5 },
  right: { textAlign: "right" },
  blush: { color: "#f4a3b1" },
  number: { fontFamily: face.light, fontSize: 28, lineHeight: 32, color: "#f4a3b1", textAlign: "right" },
  bottom: { gap: space.s },
  city: { fontFamily: face.light, fontSize: 34, lineHeight: 36, color: color.cream, letterSpacing: 0.4, textTransform: "uppercase" },
  meridian: { flexDirection: "row", alignItems: "center", gap: space.s, marginTop: space.s },
  meridianLine: { flex: 1, height: 1, backgroundColor: "rgba(244,163,177,0.8)" },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  who: { gap: 2 },
  name: { fontFamily: face.light, fontSize: 28, lineHeight: 34, color: color.ink },
  fact: { minHeight: 38, borderBottomWidth: 1, borderBottomColor: "rgba(39,38,45,0.14)" },
  sign: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  signed: { gap: 4 },
  signLine: { borderTopWidth: 1, borderTopColor: "rgba(39,38,45,0.5)", paddingTop: 5, paddingRight: space.l },
  stamp: { width: 66, height: 66, borderRadius: 33, borderWidth: 1.25, borderStyle: "dashed", borderColor: color.action, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-10deg" }] },
  stampWords: { textAlign: "center" },
  hint: { flexDirection: "row", alignItems: "center", gap: space.s },
});
