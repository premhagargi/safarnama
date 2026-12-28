import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo } from "react";
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { between } from "~/morph/math";
import { color } from "~/theme/tokens";
import { OnTop } from "~/ui/OnTop";
import { Txt } from "~/ui/Txt";
import { COVER, HOLD, TIMES, windowStore, type Opening } from "./window";

/** Sits above everything, and draws nothing until someone signs in. */
export function WindowHost() {
  const opening = windowStore.useValue();
  return opening ? (
    <OnTop>
      <CabinWindow key={opening.id} opening={opening} />
    </OnTop>
  ) : null;
}

/** A rounded rectangle as a path, so it can be cut out of the wall. */
const pane = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

const slow = (k: number) => {
  "worklet";
  return k * k * (3 - 2 * k);
};

/**
 * A seat by the window: the shade slides up on a morning sky, then we go
 * through the window and the app is on the other side. The hole in the wall is
 * a real one, so the app shows through it. Each part is one still picture that
 * is only moved, scaled or faded, which any phone can do smoothly.
 */
function CabinWindow({ opening }: { opening: Opening }) {
  const { width: W, height: H } = useWindowDimensions();
  const calm = useReducedMotion();
  const ms = useSharedValue(0);
  const seen = useSharedValue(0);

  const view = useMemo(() => {
    const w = Math.round(Math.min(W * 0.58, H * 0.32));
    const h = Math.round(w * 1.42);
    const r = Math.round(w * 0.42);
    const x = Math.round((W - w) / 2);
    const y = Math.round(H * 0.45 - h / 2);
    // Far enough that the round corners have left the screen too.
    const through = Math.max(W / w, (Math.max(y + h / 2, H - y - h / 2) * 2) / h) * 1.42;
    return { w, h, r, x, y, cy: y + h / 2, through };
  }, [W, H]);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility("You’re signed in");
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (run: () => void, wait: number) => void timers.push(setTimeout(run, wait));
    seen.set(withTiming(1, { duration: COVER }));
    later(() => {
      // The page behind changes while nothing here moves, so a slow phone does its heavy work out of sight.
      opening.covered();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (calm) later(() => seen.set(withTiming(0, { duration: COVER })), HOLD);
          else ms.set(withTiming(TIMES.end, { duration: TIMES.end, easing: Easing.linear }));
          // A timer, not the animation's own end, so a phone that skips animations still lets the guest in.
          later(() => windowStore.set((now) => (now?.id === opening.id ? null : now)), (calm ? HOLD + COVER : TIMES.end) + 60);
        })
      );
    }, COVER + 30);
    return () => timers.forEach(clearTimeout);
  }, [calm, ms, opening, seen]);

  const all = useAnimatedStyle(() => ({ opacity: seen.get() }));
  const go = useAnimatedStyle(() => {
    const k = between(ms.get(), TIMES.goFrom, TIMES.end);
    // Slow to leave the seat, then through.
    return { transform: [{ scale: 1 + (view.through - 1) * k * k * k }] };
  });
  const shade = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? -view.h * 0.93 : -slow(between(ms.get(), 0, TIMES.shadeTo)) * view.h * 0.93 }] }));
  const sky = useAnimatedStyle(() => ({ opacity: 1 - between(ms.get(), TIMES.goFrom + 150, TIMES.goFrom + 340) }));
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: -(ms.get() / TIMES.end) * 26 }] }));
  const wall = useAnimatedStyle(() => ({ opacity: 1 - between(ms.get(), TIMES.end - 90, TIMES.end) }));
  const words = useAnimatedStyle(() => ({ opacity: calm ? 1 : 1 - between(ms.get(), TIMES.goFrom, TIMES.goFrom + 160) }));

  const { w, h, r, x, y, cy } = view;
  const gap = w + 64;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, all]} accessible accessibilityRole="image" accessibilityLabel="You’re signed in. An aeroplane window opening on the sky">
      <Animated.View testID="through" style={[StyleSheet.absoluteFill, { transformOrigin: [W / 2, cy, 0] }, go]}>
        <Animated.View style={[{ position: "absolute", left: x - 6, top: y - 6, width: w + 12, height: h + 12, overflow: "hidden", borderRadius: r }, sky]}>
          <LinearGradient colors={["#7fbdd0", "#bfe0e6", "#fbe6bd", "#f6c7a4"]} locations={[0, 0.42, 0.72, 1]} style={StyleSheet.absoluteFill} />
          <Animated.View style={[StyleSheet.absoluteFill, drift]}>
            <Svg width={w + 60} height={h + 12} viewBox="0 0 260 296" preserveAspectRatio="xMidYMid slice">
              <Circle cx={92} cy={150} r={25} fill="#f3b63f" />
              <G fill="#fffdf9">
                <Path d="M20 78 a13 13 0 0 1 22 -9 a18 18 0 0 1 33 3 a12 12 0 0 1 13 16 H22 a8 8 0 0 1 -2 -10Z" opacity={0.9} />
                <Path d="M168 112 a10 10 0 0 1 17 -7 a14 14 0 0 1 26 3 a9 9 0 0 1 9 12 H170 a6 6 0 0 1 -2 -8Z" opacity={0.75} />
                <Path d="M-10 214 a26 26 0 0 1 40 -16 a34 34 0 0 1 58 2 a28 28 0 0 1 46 4 a30 30 0 0 1 52 0 a26 26 0 0 1 44 4 a24 24 0 0 1 40 10 V300 H-10Z" opacity={0.72} />
                <Path d="M-10 246 a30 30 0 0 1 48 -10 a36 36 0 0 1 62 6 a30 30 0 0 1 52 -2 a34 34 0 0 1 58 6 a28 28 0 0 1 60 8 V300 H-10Z" />
              </G>
            </Svg>
          </Animated.View>
          <Svg width={w + 12} height={h + 12} viewBox="0 0 220 304" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Path d="M220 262 L58 206 L50 210 L220 296Z" fill="#e9eef0" />
            <Path d="M220 280 L50 210 L220 296Z" fill="#b9c9cf" />
            <Path d="M58 206 L46 172 Q44 167 50 168 L56 169 L72 211Z" fill="#c42746" />
          </Svg>
        </Animated.View>

        {/* Slides up behind the wall, so it needs no edge of its own. */}
        <Animated.View style={[{ position: "absolute", left: x - 6, top: y - 8, width: w + 12, height: h + 14 }, sky]}>
          <Animated.View style={[styles.shade, shade]}>
            {[0.2, 0.4, 0.6, 0.8].map((n) => (
              <View key={n} style={[styles.pleat, { top: `${n * 100}%` }]} />
            ))}
            <View style={styles.grip} />
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.wall, wall]}>
          <Svg width={W + 80} height={H + 80} viewBox={`-40 -40 ${W + 80} ${H + 80}`}>
            <Path fillRule="evenodd" d={`M-40 -40H${W + 40}V${H + 40}H-40Z ${pane(x, y, w, h, r)}`} fill="#f6ecdd" />
            <Path d={`M-40 ${y - 66}H${W + 40}`} stroke="#e6d8c3" strokeWidth={2} />
            <Path d={`M-40 ${y + h + 62}H${W + 40}`} stroke="#e6d8c3" strokeWidth={2} />
            {/* The seats in front and behind have theirs down. */}
            {[-gap, gap].map((d) => (
              <G key={d}>
                <Path d={pane(x + d - 15, y - 15, w + 30, h + 30, r + 13)} fill="#fffdf9" />
                <Path d={pane(x + d, y, w, h, r)} fill="#eaddca" />
                <Rect x={x + d + w / 2 - 22} y={y + h - 30} width={44} height={8} rx={4} fill="#d3c1a6" />
              </G>
            ))}
            <Path fillRule="evenodd" d={`${pane(x - 18, y - 18, w + 36, h + 36, r + 16)} ${pane(x, y, w, h, r)}`} fill="#fffdf9" />
            <Path d={pane(x - 18, y - 18, w + 36, h + 36, r + 16)} fill="none" stroke="#e6d8c3" strokeWidth={1.5} />
            <Path d={pane(x + 1.5, y + 1.5, w - 3, h - 3, r - 1.5)} fill="none" stroke="#d9c8af" strokeWidth={3} />
            <Ellipse cx={W / 2} cy={y + h + 40} rx={3} ry={3} fill="#d9c8af" />
          </Svg>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.words, { top: y + h + 84 }, words]}>
        <Txt as="title" maxFontSizeMultiplier={1.3}>
          You’re signed in
        </Txt>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wall: { position: "absolute", left: -40, top: -40, right: -40, bottom: -40 },
  shade: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#efe3d0" },
  pleat: { position: "absolute", left: 0, right: 0, height: 1.5, backgroundColor: "#e2d3bb" },
  grip: { position: "absolute", bottom: 20, alignSelf: "center", width: 52, height: 9, borderRadius: 5, backgroundColor: color.action },
  words: { position: "absolute", left: 0, right: 0, alignItems: "center" },
});
