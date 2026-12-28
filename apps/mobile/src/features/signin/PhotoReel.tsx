import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { AppState, PixelRatio, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { PHOTOS, signInPhoto, type SignInPhoto } from "./photos";

const STAYS = 4200;
/** How the drawing of the code comes up over the photos. */
export const WIPE = { duration: 950, easing: Easing.bezier(0.7, 0, 0.18, 1) };
const FADE = { duration: 1100, easing: Easing.inOut(Easing.quad) };

/**
 * Places worth going to, each fading into the next and nothing else moving.
 * A photo only takes its turn once it has loaded, so there is never a blank or
 * half-drawn one. It rests while someone types or the app is away.
 */
export function PhotoReel({ width, height, paused }: { width: number; height: number; paused: boolean }) {
  const [at, setAt] = useState(0);
  const [awake, setAwake] = useState(true);
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(new Set());
  const next = (at + 1) % PHOTOS.length;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setAwake(s === "active"));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (paused || !awake) return;
    // The next one that is ready: the very next as a rule, a later one if that photo won't load.
    const turn = setInterval(() => {
      const ready = PHOTOS.map((_, i) => (at + 1 + i) % PHOTOS.length).find((i) => i !== at && loaded.has(i));
      if (ready !== undefined) setAt(ready);
    }, STAYS);
    return () => clearInterval(turn);
  }, [at, paused, awake, loaded]);

  // The one showing, the one it is replacing, and the one that comes after. The rest load when they are near.
  const here = (i: number) => i === at || i === next || loaded.has(i) || (!loaded.has(next) && i === (at + 2) % PHOTOS.length);
  return (
    <View style={[styles.reel, { width, height, backgroundColor: PHOTOS[0]?.tone }]} accessible accessibilityRole="image" accessibilityLabel="Photos of places around the world">
      {PHOTOS.map((p, i) => (here(i) ? <Slide key={p.id} photo={p} on={i === at} width={width} onReady={() => setLoaded((s) => (s.has(i) ? s : new Set(s).add(i)))} /> : null))}
      {/* Keeps the logo and Skip readable on a bright sky. */}
      <LinearGradient colors={["rgba(20,18,24,0.42)", "rgba(20,18,24,0)"]} locations={[0, 0.3]} style={[StyleSheet.absoluteFill, styles.shade]} pointerEvents="none" />
    </View>
  );
}

/** The new one fades in on top; the old one stays whole underneath until it is covered, so the page never dips to the background. */
function Slide({ photo, on, width, onReady }: { photo: SignInPhoto; on: boolean; width: number; onReady: () => void }) {
  const seen = useSharedValue(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (on && ready) seen.set(withTiming(1, FADE));
    else if (!on) {
      const later = setTimeout(() => seen.set(0), FADE.duration + 80);
      return () => clearTimeout(later);
    }
    return undefined;
  }, [on, ready, seen]);
  const style = useAnimatedStyle(() => ({ opacity: seen.get() }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: on ? 2 : 1 }, style]}>
      <Image
        source={signInPhoto(photo.id, width, PixelRatio.get())}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={photo.at}
        cachePolicy="memory-disk"
        onLoad={() => {
          setReady(true);
          onReady();
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ reel: { overflow: "hidden" }, shade: { zIndex: 3 } });
