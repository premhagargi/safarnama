import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { between } from "~/morph/math";

/** The drawing is laid out on this grid and scaled to fit. */
const W = 360;
const H = 300;
const PLAY = 2300;

const settle = (k: number) => {
  "worklet";
  return 1 - (1 - k) ** 3;
};
/** Arrives a touch past its place and comes back, once. */
const land = (k: number) => {
  "worklet";
  const c = 1.4;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
};

/**
 * The code on its way: a letter flies in, lands on the phone, opens, and six
 * digits come up out of it. One clock drives all of it. A new code plays the
 * letter again; a wrong one shakes it; the right one puts a tick on it.
 */
export function CodeArt({ width, height, sentAt, look }: { width: number; height: number; sentAt: number; look: "sent" | "wrong" | "right" }) {
  const calm = useReducedMotion();
  const keyboard = useReanimatedKeyboardAnimation();
  const p = useSharedValue(calm ? 1 : 0);
  const phone = useSharedValue(calm ? 1 : 0);
  const float = useSharedValue(0);
  const shake = useSharedValue(0);
  const tick = useSharedValue(0);

  useEffect(() => {
    if (calm) return;
    phone.set(withDelay(380, withSpring(1, { mass: 1, stiffness: 120, damping: 16 })));
    float.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(float);
  }, [calm, phone, float]);
  useEffect(() => {
    if (calm) return;
    p.set(0);
    p.set(withDelay(560, withTiming(1, { duration: PLAY, easing: Easing.linear })));
  }, [sentAt, calm, p]);
  useEffect(() => {
    if (look === "wrong" && !calm) shake.set(withSequence(withTiming(-1, { duration: 60 }), withTiming(1, { duration: 90 }), withTiming(-0.6, { duration: 80 }), withTiming(0, { duration: 80 })));
    tick.set(look === "right" ? (calm ? 1 : withSpring(1, { mass: 1, stiffness: 220, damping: 13 })) : withTiming(0, { duration: 120 }));
  }, [look, calm, shake, tick]);

  const scale = Math.min((width * 0.86) / W, (height - 72) / H, 1.15);
  // The keyboard takes most of the room, so the drawing gets smaller and moves up into what is left.
  const fit = useAnimatedStyle(() => ({ transform: [{ translateY: -keyboard.progress.get() * height * 0.17 }, { scale: scale * (1 - keyboard.progress.get() * 0.42) }] }));

  const ground = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + 0.3 * phone.get() }] }));
  const held = useAnimatedStyle(() => ({ opacity: Math.min(1, phone.get() * 2), transform: [{ translateY: (1 - phone.get()) * 150 - float.get() * 5 }, { rotate: `${(1 - phone.get()) * 10}deg` }] }));
  const letter = useAnimatedStyle(() => {
    const k = settle(between(p.get(), 0, 0.34));
    return {
      opacity: between(p.get(), 0, 0.06),
      transform: [{ translateX: (1 - k) * 210 + shake.get() * 9 }, { translateY: (1 - k) * -130 + Math.sin(k * Math.PI) * 36 - float.get() * 9 }, { rotate: `${(1 - k) * 46 + shake.get() * 4}deg` }, { scale: 0.45 + 0.55 * k }],
    };
  });
  const shut = useAnimatedStyle(() => ({ opacity: p.get() < 0.46 ? 1 : 0, transform: [{ scaleY: 1 - between(p.get(), 0.38, 0.46) }] }));
  const open = useAnimatedStyle(() => ({ opacity: p.get() < 0.46 ? 0 : 1, transform: [{ scaleY: settle(between(p.get(), 0.46, 0.56)) }] }));
  const sheet = useAnimatedStyle(() => ({ opacity: p.get() < 0.5 ? 0 : 1, transform: [{ translateY: (1 - land(between(p.get(), 0.5, 0.72))) * 58 }] }));
  const spark = useAnimatedStyle(() => {
    const k = land(between(p.get(), 0.82, 1));
    return { opacity: Math.min(1, k), transform: [{ scale: k }] };
  });
  const good = useAnimatedStyle(() => ({ opacity: Math.min(1, tick.get() * 2), transform: [{ scale: tick.get() }] }));

  return (
    <View style={[styles.room, { width, height }]} accessible accessibilityRole="image" accessibilityLabel={look === "right" ? "The code is right" : "A letter with a six-digit code arriving on a phone"}>
      <Animated.View style={[styles.board, fit]}>
        <Layer style={ground}>
          <Path d="M180 20 C268 14 330 74 324 150 C318 232 256 282 176 278 C92 274 34 222 38 146 C42 74 100 26 180 20Z" fill="#fffdf9" opacity={0.62} />
          <Ellipse cx={176} cy={276} rx={86} ry={9} fill="#8cc3cc" opacity={0.45} />
        </Layer>
        <Layer style={held}>
          <G transform="translate(156 150) rotate(-9)">
            <Rect x={-66} y={-116} width={132} height={232} rx={30} fill="#27262d" />
            <Rect x={-68.5} y={-62} width={4} height={26} rx={2} fill="#3f3d45" />
            <Rect x={-57} y={-107} width={114} height={214} rx={22} fill="#fff6ea" />
            <Rect x={-17} y={-99} width={34} height={9} rx={4.5} fill="#27262d" />
            <Rect x={-44} y={-74} width={50} height={9} rx={4.5} fill="#e6d4bf" />
            <Rect x={-44} y={-56} width={30} height={9} rx={4.5} fill="#efe0cd" />
            <Circle cx={-34} cy={-22} r={10} fill="#f7c9d1" />
            <Rect x={-16} y={-29} width={58} height={7} rx={3.5} fill="#e6d4bf" />
            <Rect x={-16} y={-17} width={36} height={7} rx={3.5} fill="#efe0cd" />
            <Circle cx={-34} cy={64} r={10} fill="#cfe3d2" />
            <Rect x={-16} y={57} width={58} height={7} rx={3.5} fill="#e6d4bf" />
            <Rect x={-16} y={69} width={42} height={7} rx={3.5} fill="#efe0cd" />
          </G>
        </Layer>
        <Animated.View style={[StyleSheet.absoluteFill, letter]}>
          <Flap style={open}>
            <Path d="M130 145 L200 88 Q206 83 212 88 L282 145Z" fill="#9d1834" />
          </Flap>
          <Layer>
            <Rect x={130} y={138} width={152} height={102} rx={16} fill="#9d1834" />
          </Layer>
          <Animated.View style={[StyleSheet.absoluteFill, sheet]}>
            <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
              <Rect x={142} y={98} width={128} height={118} rx={12} fill="#ffffff" />
              <Rect x={176} y={112} width={60} height={7} rx={3.5} fill="#f7c9d1" />
            </Svg>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <Digit key={n} at={n} p={p} />
            ))}
          </Animated.View>
          <Layer>
            <Path d="M130 158 L196 204 Q206 211 216 204 L282 158 V224 Q282 240 266 240 H146 Q130 240 130 224Z" fill="#c42746" />
            <Path d="M134 235 L188 193 Q206 207 224 193 L278 235 Q274 240 266 240 H146 Q138 240 134 235Z" fill="#d6405d" />
          </Layer>
          <Flap style={shut}>
            <Path d="M130 145 Q132 138 146 138 H266 Q280 138 282 145 L214 200 Q206 206 198 200Z" fill="#e55a73" />
          </Flap>
          <Animated.View style={[styles.tick, good]}>
            <Svg width={52} height={52} viewBox="0 0 52 52">
              <Circle cx={26} cy={26} r={26} fill="#fffdf9" />
              <Circle cx={26} cy={26} r={21} fill="#2f5f3d" />
              <Path d="M17 26.5 L23.5 33 L35.5 20.5" stroke="#fff6ea" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Animated.View>
        </Animated.View>
        <Layer style={spark}>
          <Path d="M306 74 Q309 87 322 90 Q309 93 306 106 Q303 93 290 90 Q303 87 306 74Z" fill="#e0a43a" />
          <Path d="M66 92 Q68 100 76 102 Q68 104 66 112 Q64 104 56 102 Q64 100 66 92Z" fill="#e55a73" />
          <Circle cx={312} cy={214} r={6} fill="#8cc3cc" />
          <Circle cx={52} cy={196} r={5} fill="#e0a43a" />
        </Layer>
      </Animated.View>
    </View>
  );
}

type Moving = ReturnType<typeof useAnimatedStyle>;

function Layer({ style, children }: { style?: Moving; children: ReactNode }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

/** Folds on the line where it joins the envelope. */
function Flap({ style, children }: { style: Moving; children: ReactNode }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.hinge, style]}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {children}
      </Svg>
    </Animated.View>
  );
}

/** One of six, coming up in turn. */
function Digit({ at, p }: { at: number; p: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const k = land(between(p.get(), 0.66 + at * 0.035, 0.76 + at * 0.035));
    return { opacity: Math.min(1, Math.max(0, k * 2)), transform: [{ scale: Math.max(0, k) }] };
  });
  return <Animated.View style={[styles.digit, { left: 152 + at * 19 }, style]} />;
}

const styles = StyleSheet.create({
  room: { alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: "#cde7ec", paddingTop: 36 },
  board: { width: W, height: H },
  hinge: { transformOrigin: [W / 2, 145, 0] },
  digit: { position: "absolute", top: 132, width: 13, height: 13, borderRadius: 6.5, backgroundColor: "#c42746" },
  tick: { position: "absolute", left: 254, top: 206 },
});
