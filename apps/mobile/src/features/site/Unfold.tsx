import { StatusBar } from "expo-status-bar";
import { type ReactNode } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeIn, useAnimatedScrollHandler, useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CatalogueTrip } from "~/lib/trips";
import { between } from "~/morph/math";
import { ToPhoto, useDragBack, useMorph } from "~/morph/target";
import { color, space } from "~/theme/tokens";
import { RoundButton } from "~/ui/Button";
import { Txt } from "~/ui/Txt";
import { TopShade, TripPhoto } from "../TripPhoto";
import { ScrollProvider } from "./scroll";
import { usePast } from "./SitePage";

/** A page that grows out of the card it was tapped on: the photo travels to the top, then the rest is built and comes in under it. */
export function Unfold({ trip, shape, title, over, right, children }: { /** Whose lead photo it wears. */ trip: CatalogueTrip | undefined; /** Width over height, the same as on the card. */ shape: number; title: string; /** Words that sit on the photo. */ over?: ReactNode; right?: ReactNode; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { t, scroll, close, ready, settled } = useMorph();
  const { page, edge } = useDragBack();
  const tall = Math.round(width / shape);
  const bar = top + 60;
  const turn = tall - bar;
  const dark = usePast(turn, scroll);
  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn - 30, turn) }));
  const chrome = useAnimatedStyle(() => ({ opacity: between(t.get(), 0.3, 0.9) }));
  const ground = useAnimatedStyle(() => ({ opacity: between(t.get(), 0, 0.4) }));
  const sink = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scroll.get()) * 0.25 }] }));
  const photo = trip?.photos[0];
  return (
    <ScrollProvider value={scroll}>
      <GestureDetector gesture={edge}>
        <View style={styles.fill} collapsable={false}>
          <StatusBar style={dark ? "dark" : "light"} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.paper, ground]} />
          <GestureDetector gesture={page}>
            <KeyboardAwareScrollView bottomOffset={96} onScroll={onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + space.xl }}>
              <View style={{ width, height: tall, zIndex: 1 }}>
                <ToPhoto style={StyleSheet.absoluteFill}>
                  <Animated.View style={[StyleSheet.absoluteFill, sink]}>{photo && trip ? <TripPhoto photo={photo} tone={trip.tone} width={settled ? width : 0} soft={Boolean(over)} arriving={t} onReady={ready} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: trip?.tone ?? "#d8c7b2" }]} />}</Animated.View>
                  <TopShade height={top + 80} arriving={t} />
                </ToPhoto>
                {over ? <View style={styles.over}>{over}</View> : null}
              </View>
              {settled ? (
                <Animated.View entering={FadeIn.duration(220)} style={styles.paper}>
                  {children}
                </Animated.View>
              ) : null}
            </KeyboardAwareScrollView>
          </GestureDetector>
          <View style={[styles.top, { height: bar, paddingTop: top + space.s }]} pointerEvents="box-none">
            <Animated.View style={[StyleSheet.absoluteFill, styles.solid, solid]} pointerEvents="none" />
            <Animated.View style={[styles.buttons, chrome]} pointerEvents="box-none">
              <RoundButton icon="arrowLeft" label="Back" on={dark ? "page" : "photo"} onPress={close} />
              <Animated.View style={[styles.name, solid]} pointerEvents="none">
                <Txt as="heading" numberOfLines={1}>
                  {title}
                </Txt>
              </Animated.View>
              {right}
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
    </ScrollProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  paper: { backgroundColor: color.paper },
  over: { position: "absolute", left: space.gutter, right: space.gutter, bottom: space.gutter, pointerEvents: "none" },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: space.gutter },
  solid: { backgroundColor: color.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.paperLine },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.m },
  name: { flex: 1 },
});
