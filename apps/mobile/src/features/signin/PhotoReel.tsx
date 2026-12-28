import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, FadeInDown, FadeOutUp, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useCatalogue } from "~/lib/catalogue";
import { photoUrl } from "~/lib/photos";
import { splitName, isAbroad } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Txt } from "~/ui/Txt";

interface Slide {
  key: string;
  place: string;
  source: number | string;
  at: { left: `${number}%`; top: `${number}%` };
}

const STAYS = 3800;
export const WIPE = { duration: 950, easing: Easing.bezier(0.7, 0, 0.18, 1) };
const FIRST: Slide = { key: "kutch", place: "Kutch", source: require("~assets/first-open.webp") as number, at: { left: "70%", top: "70%" } };

/** One photo a place: ours first, then the ones abroad. The first is in the app, so the page never opens empty. */
function useSlides(width: number): Slide[] {
  const { data } = useCatalogue();
  return useMemo(() => {
    const seen = new Set([FIRST.key]);
    const rest = [...(data?.trips ?? [])]
      .sort((a, b) => Number(isAbroad(a)) - Number(isAbroad(b)))
      .flatMap((t): Slide[] => {
        const photo = t.photos[0];
        if (!photo || seen.has(t.destination)) return [];
        seen.add(t.destination);
        return [{ key: t.destination, place: splitName(t.name).place, source: photoUrl(photo, width, 2), at: { left: `${photo.frame.x}%`, top: `${photo.frame.y}%` } }];
      });
    return [FIRST, ...rest];
  }, [data, width]);
}

/**
 * The places we go, one after another. Each new photo rises over the last while
 * its picture stays almost still, like a window blind going up. It rests while
 * someone types or the app is away.
 */
export function PhotoReel({ width, height, paused }: { width: number; height: number; paused: boolean }) {
  const slides = useSlides(width);
  const calm = useReducedMotion();
  const [at, setAt] = useState(0);
  const [awake, setAwake] = useState(true);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const good = slides.filter((s) => !failed.has(s.key));
  const now = good[at % good.length] ?? FIRST;
  const before = good[(at - 1 + good.length) % good.length] ?? FIRST;
  const after = good[(at + 1) % good.length];

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setAwake(s === "active"));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (paused || !awake || good.length < 2) return;
    const timer = setTimeout(() => setAt((n) => n + 1), STAYS + (calm ? 2000 : 0));
    return () => clearTimeout(timer);
  }, [at, paused, awake, good.length, calm]);

  const drop = (key: string) => setFailed((s) => new Set(s).add(key));
  return (
    <View style={[styles.reel, { width, height }]} accessible accessibilityRole="image" accessibilityLabel={`Photos of places we go. Now ${now.place}`}>
      {at > 0 ? <Image key={`b-${before.key}`} source={before.source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={before.at} cachePolicy="memory-disk" /> : null}
      <Rising key={`${at}-${now.key}`} slide={now} height={height} still={at === 0} calm={calm} onFail={() => drop(now.key)} />
      {/* The next one loads here unseen, so it is ready when its turn comes. */}
      {after && after.key !== now.key ? <Image source={after.source} style={styles.ahead} cachePolicy="memory-disk" onError={() => drop(after.key)} /> : null}
      <LinearGradient colors={["rgba(20,18,24,0.42)", "rgba(20,18,24,0)", "rgba(20,18,24,0)", "rgba(20,18,24,0.5)"]} locations={[0, 0.28, 0.6, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.name}>
        <Icon name="pin" size={18} color={color.cream} />
        <View style={styles.words}>
          <Animated.View key={now.key} entering={calm ? undefined : FadeInDown.duration(420).delay(260)} exiting={calm ? undefined : FadeOutUp.duration(260)}>
            <Txt as="label" tone="cream">
              {now.place}
            </Txt>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

function Rising({ slide, height, still, calm, onFail }: { slide: Slide; height: number; still: boolean; calm: boolean; onFail: () => void }) {
  const up = useSharedValue(still ? 1 : 0);
  const near = useSharedValue(0);
  useEffect(() => {
    if (!still) up.set(withTiming(1, calm ? { duration: 500 } : WIPE));
    if (!calm) near.set(withTiming(1, { duration: STAYS + 1600, easing: Easing.linear }));
    return () => cancelAnimation(near);
  }, [still, calm, up, near]);
  const blind = useAnimatedStyle(() => (calm ? { opacity: up.get() } : { transform: [{ translateY: (1 - up.get()) * height }] }));
  const picture = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? 0 : (up.get() - 1) * height * 0.72 }, { scale: 1.02 + near.get() * 0.09 }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.clip, blind]}>
      <Animated.View style={[StyleSheet.absoluteFill, picture]}>
        <Image source={slide.source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={slide.at} cachePolicy="memory-disk" onError={onFail} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  reel: { overflow: "hidden", backgroundColor: "#b9a58c" },
  clip: { overflow: "hidden" },
  ahead: { position: "absolute", width: 2, height: 2, opacity: 0 },
  name: { position: "absolute", left: space.gutter, bottom: 44, flexDirection: "row", alignItems: "center", gap: 6, height: 24 },
  words: { height: 24, justifyContent: "center" },
});
