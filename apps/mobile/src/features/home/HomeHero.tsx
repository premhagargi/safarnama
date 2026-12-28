import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { between } from "~/morph/math";
import { color, face, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { useScroll } from "../site/scroll";

const IN = { duration: 760, easing: Easing.bezier(0.2, 0.7, 0.2, 1) };

/** Most of the screen, like the site's own opener. */
export function useHeroHeight() {
  const { height } = useWindowDimensions();
  return Math.round(Math.min(height * 0.82, 760));
}

/**
 * The site's opening photo and words. As the page moves up, the photo draws
 * back into a rounded frame and sinks slower than the page, and the words lift
 * off it, all tied to the finger.
 */
export function HomeHero() {
  const tall = useHeroHeight();
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const scroll = useScroll();
  const calm = useReducedMotion();
  const came = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!calm) came.set(withDelay(120, withTiming(1, IN)));
  }, [calm, came]);

  const frame = useAnimatedStyle(() => {
    const k = calm ? 0 : between(scroll.get(), 0, tall);
    return { borderRadius: 36 * Math.min(1, k * 2.5), transform: [{ scale: 1 - k * 0.09 }] };
  });
  const photo = useAnimatedStyle(() => {
    const y = scroll.get();
    const k = calm ? 0 : between(y, 0, tall);
    // Pulled down past the top, the photo grows to fill the gap instead of showing the page behind it.
    const pull = calm ? 0 : Math.max(0, -y) / tall;
    return { transform: [{ translateY: k * tall * 0.16 }, { scale: 1.04 + k * 0.08 + pull }] };
  });
  const words = useAnimatedStyle(() => {
    const k = calm ? 0 : between(scroll.get(), 0, tall * 0.55);
    return { opacity: came.get() * (1 - k), transform: [{ translateY: (1 - came.get()) * 28 - k * 70 }] };
  });

  return (
    <View style={{ height: tall }}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.frame, frame]}>
        <Animated.View style={[StyleSheet.absoluteFill, photo]}>
          <Image source={require("~assets/home/hero.webp")} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: "50%", top: "42%" }} accessibilityLabel="Green valley slopes under a bank of cloud" />
        </Animated.View>
        <LinearGradient colors={["rgba(0,0,0,0.42)", "rgba(0,0,0,0.18)", "rgba(0,0,0,0.3)", "rgba(0,0,0,0.42)"]} locations={[0, 0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[styles.words, { paddingTop: top + 56 }, words]}>
        <Txt as="headline" tone="cream" accessibilityRole="header" style={[styles.center, width < 380 ? styles.small : styles.big]}>
          Some places you visit.{"\n"}
          <Txt as="headline" tone="cream" style={[styles.light, width < 380 ? styles.small : styles.big]}>
            Some you’re let into.
          </Txt>
        </Txt>
        <Txt tone="cream" maxFontSizeMultiplier={1.3} style={styles.center}>
          One X Destiny runs hosted small-group tours and stay-led vacations across India and beyond.
        </Txt>
        <View style={styles.pills}>
          <Press onPress={() => router.push("/tours")} style={[styles.pill, styles.solid]}>
            <Txt as="label" maxFontSizeMultiplier={1.2}>
              Browse tours
            </Txt>
            <View style={[styles.dot, { backgroundColor: color.action }]}>
              <Icon name="arrowUpRight" size={16} color={color.cream} stroke={2.2} />
            </View>
          </Press>
          <Press onPress={() => router.push("/club")} style={[styles.pill, styles.glass]}>
            <Txt as="label" tone="cream" maxFontSizeMultiplier={1.2}>
              Join the club
            </Txt>
            <View style={[styles.dot, { backgroundColor: color.cream }]}>
              <Icon name="arrowUpRight" size={16} color={color.ink} stroke={2.2} />
            </View>
          </Press>
        </View>
      </Animated.View>
      <Press onPress={() => router.push("/search")} give={0.985} accessibilityLabel="Search trips. Where do you want to go?" style={styles.search}>
        <Icon name="search" size={18} />
        <Txt tone="soft" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.fill}>
          Where do you want to go?
        </Txt>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", backgroundColor: "#39403a" },
  words: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.m, paddingBottom: 74, gap: space.l },
  center: { textAlign: "center", textShadowColor: "rgba(0,0,0,0.5)", textShadowRadius: 14 },
  big: { fontSize: 27, lineHeight: 32 },
  small: { fontSize: 24, lineHeight: 29 },
  light: { fontFamily: face.regular },
  pills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.m, paddingTop: space.xs },
  pill: { flexDirection: "row", alignItems: "center", gap: space.m, height: 42, paddingLeft: space.gutter, paddingRight: space.s + 2, borderRadius: radius.pill },
  solid: { backgroundColor: color.cream },
  glass: { backgroundColor: "rgba(39, 38, 45, 0.5)", borderWidth: 1, borderColor: "rgba(255, 246, 234, 0.45)" },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  search: { position: "absolute", left: space.l, right: space.l, bottom: space.gutter, height: 50, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.gutter, backgroundColor: color.surface, boxShadow: "0 18px 40px -16px rgba(39, 38, 45, 0.45)" },
  fill: { flex: 1 },
});
