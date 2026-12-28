import { router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { goBack } from "~/lib/back";
import { between } from "~/morph/math";
import { color, space } from "~/theme/tokens";
import { RoundButton } from "~/ui/Button";
import { Txt } from "~/ui/Txt";
import { useBarRoom } from "../bar/room";
import { Headline, Kicker, SitePhoto } from "./kit";
import { ScrollProvider } from "./scroll";

/**
 * A page of the site, in the app. Its big headline scrolls away and the small
 * title takes its place in the bar. On the bottom bar it has the menu where
 * Back would be, because there is nothing to go back to.
 */
export function SitePage({ title, home = "/", inBar = false, hero, right, children }: { title: string; home?: Href; inBar?: boolean; hero: ReactNode; right?: ReactNode; children?: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const room = useBarRoom();
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  const named = useAnimatedStyle(() => ({ opacity: between(scroll.get(), 60, 110) }));
  const bar = top + 60;
  return (
    <ScrollProvider value={scroll}>
      <View style={styles.page}>
        <StatusBar style="dark" />
        <KeyboardAwareScrollView bottomOffset={96} onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: bar, paddingBottom: inBar ? room : bottom + space.xl }}>
          {hero}
          {children}
        </KeyboardAwareScrollView>
        <View style={[styles.bar, { height: bar, paddingTop: top + space.s }]} pointerEvents="box-none">
          <View style={[StyleSheet.absoluteFill, styles.ground]} />
          <Animated.View style={[StyleSheet.absoluteFill, styles.rule, named]} pointerEvents="none" />
          {inBar ? <RoundButton icon="menu" label="Menu" onPress={() => router.push("/menu")} /> : <RoundButton icon="arrowLeft" label="Back" onPress={goBack(home)} />}
          <Animated.View style={[styles.name, named]} pointerEvents="none">
            <Txt as="heading" numberOfLines={1}>
              {title}
            </Txt>
          </Animated.View>
          {right}
        </View>
      </View>
    </ScrollProvider>
  );
}

/** The top of a page: label, headline, and one paragraph. */
export function PageHead({ kicker, lead, rest, quiet, intro, photo, children }: { kicker?: string; lead: string; rest?: string; quiet?: boolean; intro?: string; photo?: string; children?: ReactNode }) {
  return (
    <View style={styles.head}>
      {kicker ? <Kicker>{kicker}</Kicker> : null}
      <Headline lead={lead} rest={rest} quiet={quiet} size={38} />
      {intro ? <Txt tone="soft">{intro}</Txt> : null}
      {children}
      {photo ? <SitePhoto path={photo} style={styles.photo} /> : null}
    </View>
  );
}

/** Runs once the page has scrolled past a point, and again when it comes back. */
export function usePast(at: number, scroll: ReturnType<typeof useSharedValue<number>>) {
  const [past, setPast] = useState(false);
  useAnimatedReaction(
    () => scroll.get() > at,
    (now, before) => {
      if (now !== before) scheduleOnRN(setPast, now);
    }
  );
  return past;
}

export const padded: StyleProp<ViewStyle> = { paddingHorizontal: space.gutter };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  bar: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.gutter, paddingBottom: space.s },
  ground: { backgroundColor: color.paper },
  rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.paperLine },
  name: { flex: 1 },
  head: { paddingHorizontal: space.gutter, paddingTop: space.m, paddingBottom: space.xl, gap: space.m },
  photo: { height: 220, borderRadius: 20, marginTop: space.m },
});
