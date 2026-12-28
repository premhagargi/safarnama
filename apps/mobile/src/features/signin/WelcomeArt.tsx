import { useEffect, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { between } from "~/morph/math";
import { WELCOME_MS } from "./useSignIn";

/** The drawing is laid out on this grid and scaled to fit. */
const W = 360;
const H = 300;
/** The opening of the door on that grid. */
const DOOR = { x: 118, y: 52, w: 116, h: 208 };

const settle = (k: number) => {
  "worklet";
  return 1 - (1 - k) ** 3;
};
const land = (k: number) => {
  "worklet";
  const c = 1.5;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
};

/**
 * The code was right: warm light spreads out from where the letter was, a door
 * comes up in it and swings open on morning hills, with a packed bag beside it.
 * One clock drives all of it, and it only ever moves whole layers.
 */
export function WelcomeArt({ width, height, from }: { width: number; height: number; /** Where the light starts, from the top of the page. */ from: number }) {
  const calm = useReducedMotion();
  const p = useSharedValue(calm ? 1 : 0);
  const shown = useSharedValue(calm ? 0 : 1);
  useEffect(() => {
    if (calm) shown.set(withTiming(1, { duration: 200 }));
    else p.set(withTiming(1, { duration: WELCOME_MS, easing: Easing.linear }));
  }, [calm, p, shown]);

  const scale = Math.min((width * 0.88) / W, (height - 92) / H, 1.2);
  // Wide enough to reach past the page's far corners from where it starts.
  const reach = Math.ceil(Math.hypot(width / 2, height + from)) + 40;

  const all = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const light = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, settle(between(p.get(), 0, 0.4))) }] }));
  const ground = useAnimatedStyle(() => {
    const k = settle(between(p.get(), 0.12, 0.42));
    return { opacity: k, transform: [{ scale: 0.75 + 0.25 * k }] };
  });
  const house = useAnimatedStyle(() => {
    const k = between(p.get(), 0.14, 0.44);
    return { opacity: Math.min(1, k * 3), transform: [{ translateY: (1 - land(k)) * 70 }, { scale: 0.86 + 0.14 * land(k) }] };
  });
  const leaf = useAnimatedStyle(() => ({ transform: [{ perspective: 620 }, { rotateY: `${-settle(between(p.get(), 0.42, 0.8)) * 68}deg` }] }));
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - settle(between(p.get(), 0.46, 0.92))) * 62 }] }));
  const spill = useAnimatedStyle(() => ({ opacity: 0.85 * between(p.get(), 0.46, 0.78) }));
  const bag = useAnimatedStyle(() => {
    const k = between(p.get(), 0.36, 0.64);
    return { opacity: Math.min(1, k * 4), transform: [{ translateY: (1 - land(k)) * -46 }] };
  });
  const tag = useAnimatedStyle(() => {
    const k = between(p.get(), 0.6, 1);
    return { opacity: between(p.get(), 0.36, 0.44), transform: [{ translateY: (1 - land(between(p.get(), 0.36, 0.64))) * -46 }, { rotate: `${Math.sin(k * Math.PI * 3) * (1 - k) * 20}deg` }] };
  });
  const plant = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, land(between(p.get(), 0.3, 0.6))) }] }));
  const spark = useAnimatedStyle(() => {
    const k = land(between(p.get(), 0.72, 1));
    return { opacity: Math.min(1, Math.max(0, k)), transform: [{ scale: Math.max(0.001, k) }] };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, all]} accessible accessibilityRole="image" accessibilityLabel="A door opening on morning hills, with a packed bag beside it" pointerEvents="none">
      <Animated.View style={[styles.light, { left: width / 2 - reach, top: from - reach, width: reach * 2, height: reach * 2, borderRadius: reach }, light]} />
      <View style={[styles.room, { width, height }]}>
        <View style={[styles.board, { transform: [{ scale }] }]}>
          <Layer style={ground}>
            <Path d="M184 16 C272 12 334 70 328 148 C322 232 258 280 178 278 C92 276 32 226 36 146 C40 70 104 20 184 16Z" fill="#fffdf9" opacity={0.6} />
            <Ellipse cx={182} cy={266} rx={128} ry={11} fill="#e0a43a" opacity={0.32} />
          </Layer>
          <Layer style={spill}>
            <Path d="M122 260 H230 L272 284 H92Z" fill="#fffdf9" />
          </Layer>
          <Animated.View style={[StyleSheet.absoluteFill, house]}>
            <Layer>
              <Path d="M106 260 V110 A70 70 0 0 1 246 110 V260Z" fill="#fffdf9" />
              <Path d="M112 260 V110 A64 64 0 0 1 240 110 V260Z" fill="#ead9c1" />
            </Layer>
            <View style={styles.opening}>
              <View style={[StyleSheet.absoluteFill, styles.dawn]} />
              <Animated.View style={[styles.sun, sun]} />
              <Svg width={DOOR.w} height={DOOR.h} viewBox={`0 0 ${DOOR.w} ${DOOR.h}`} style={StyleSheet.absoluteFill}>
                <Path d="M0 122 L28 92 L50 112 L78 78 L116 118 V208 H0Z" fill="#8fbfae" />
                <Path d="M78 78 L88 91 L79 89 L71 95 L67 91Z" fill="#fffdf9" />
                <Path d="M0 142 C30 122 62 128 116 140 V208 H0Z" fill="#5e9a72" />
                <Path d="M0 168 C40 150 80 158 116 164 V208 H0Z" fill="#2f5f3d" />
                <Path d="M36 208 C46 190 74 186 66 172 C61 163 47 160 56 148 C54 160 76 162 82 174 C88 188 84 196 88 208Z" fill="#fff6ea" />
              </Svg>
            </View>
            <Animated.View style={[styles.leaf, leaf]}>
              <Svg width={DOOR.w} height={DOOR.h} viewBox={`0 0 ${DOOR.w} ${DOOR.h}`}>
                <Path d={`M0 ${DOOR.h} V58 A58 58 0 0 1 116 58 V${DOOR.h}Z`} fill="#c42746" />
                <Path d="M16 104 V60 A42 42 0 0 1 100 60 V104 Q100 110 94 110 H22 Q16 110 16 104Z" fill="#d6405d" />
                <Rect x={16} y={124} width={84} height={68} rx={8} fill="#a81c38" />
                <Rect x={24} y={132} width={68} height={52} rx={5} fill="#c42746" />
                <Circle cx={103} cy={118} r={6} fill="#f3c566" />
                <Circle cx={101.5} cy={116.5} r={2} fill="#fff6ea" />
              </Svg>
            </Animated.View>
            <Layer>
              <Rect x={98} y={256} width={156} height={10} rx={5} fill="#d8c0a0" />
            </Layer>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.root, plant]}>
            <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
              <Path d="M76 232 C60 214 58 194 66 178 C78 192 82 212 78 232Z" fill="#5e9a72" />
              <Path d="M78 234 C78 208 88 190 104 184 C106 204 98 224 80 236Z" fill="#2f5f3d" />
              <Path d="M76 236 C62 232 50 222 48 208 C62 210 74 220 78 234Z" fill="#8fbfae" />
              <Path d="M58 232 H96 L91 262 Q90 267 85 267 H69 Q64 267 63 262Z" fill="#e58a5f" />
              <Rect x={55} y={228} width={44} height={9} rx={4.5} fill="#d2754b" />
            </Svg>
          </Animated.View>
          <Layer style={bag}>
            <Path d="M272 190 V178 Q272 170 280 170 H296 Q304 170 304 178 V190" stroke="#27262d" strokeWidth={6} strokeLinecap="round" fill="none" />
            <Rect x={250} y={188} width={76} height={76} rx={14} fill="#3b8391" />
            <Rect x={250} y={216} width={76} height={7} fill="#2c6b78" />
            <Rect x={262} y={188} width={9} height={76} fill="#f3c566" />
            <Rect x={305} y={188} width={9} height={76} fill="#f3c566" />
            <Circle cx={264} cy={267} r={5} fill="#27262d" />
            <Circle cx={312} cy={267} r={5} fill="#27262d" />
          </Layer>
          <Animated.View style={[StyleSheet.absoluteFill, styles.string, tag]}>
            <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
              <Path d="M288 176 L288 200" stroke="#27262d" strokeWidth={2} strokeLinecap="round" />
              <G transform="translate(288 200)">
                <Path d="M-12 8 L-5 0 H5 L12 8 V32 Q12 37 7 37 H-7 Q-12 37 -12 32Z" fill="#fffdf9" />
                <Circle cx={0} cy={7} r={2.4} fill="#27262d" />
                <Path d="M-5.5 21 L-1.4 25.4 L6 17" stroke="#2f5f3d" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </G>
            </Svg>
          </Animated.View>
          <Layer style={spark}>
            <Path d="M296 88 Q299 101 312 104 Q299 107 296 120 Q293 107 280 104 Q293 101 296 88Z" fill="#c42746" />
            <Path d="M68 108 Q70 116 78 118 Q70 120 68 128 Q66 120 58 118 Q66 116 68 108Z" fill="#3b8391" />
            <Circle cx={270} cy={62} r={5} fill="#3b8391" />
            <Circle cx={88} cy={70} r={6} fill="#e58a5f" />
            <Circle cx={318} cy={148} r={4} fill="#e0a43a" />
          </Layer>
        </View>
      </View>
    </Animated.View>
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

const styles = StyleSheet.create({
  light: { position: "absolute", backgroundColor: "#fbe6bd" },
  room: { alignItems: "center", justifyContent: "center", paddingTop: 40 },
  board: { width: W, height: H },
  opening: { position: "absolute", left: DOOR.x, top: DOOR.y, width: DOOR.w, height: DOOR.h, borderTopLeftRadius: DOOR.w / 2, borderTopRightRadius: DOOR.w / 2, overflow: "hidden" },
  dawn: { backgroundColor: "#cde7ec" },
  sun: { position: "absolute", left: 60, top: 38, width: 48, height: 48, borderRadius: 24, backgroundColor: "#f3b63f" },
  // Swings on its left edge.
  leaf: { position: "absolute", left: DOOR.x, top: DOOR.y, width: DOOR.w, height: DOOR.h, transformOrigin: [0, DOOR.h * 0.94, 0] },
  root: { transformOrigin: [77, 266, 0] },
  string: { transformOrigin: [288, 176, 0] },
});
