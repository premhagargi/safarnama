/** Four corners that wait where the page should be, then hug the page once it is found. */
import { useImperativeHandle, useRef, type Ref } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Point, Quad } from "../core";

export type PageFrameHandle = { follow(q: Quad | null): void };
const SIZE = 44, REACH = 9;
const SHAPES = ["M4 40V20A16 16 0 0 1 20 4H40", "M4 4H24A16 16 0 0 1 40 20V40", "M40 4V24A16 16 0 0 1 24 40H4", "M4 4V24A16 16 0 0 0 20 40H40"];

export function PageFrame({ ref, width, frameHeight, offsetY, rest, color, still }: { ref: Ref<PageFrameHandle>; width: number; /** Height of the whole camera picture, which may be taller than what shows. */ frameHeight: number; offsetY: number; rest: Quad; color: string; still: boolean }) {
  const at = useRef(rest.map((p) => new Animated.ValueXY(spot(p)))).current;
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);

  const go = (q: Quad, ms: number) =>
    at.forEach((v, i) => {
      const p = q[i];
      if (p) Animated.timing(v, { toValue: spot(p), duration: still ? 0 : ms, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });

  useImperativeHandle(ref, () => ({
    follow(q) {
      if (waiting.current) clearTimeout(waiting.current);
      if (!q) {
        // One lost frame isn't a lost page.
        waiting.current = setTimeout(() => go(rest, 260), 450);
        return;
      }
      const px = q.map((p) => ({ x: p.x * width, y: p.y * frameHeight + offsetY })) as Quad;
      go(ordered(px), 140);
    },
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {at.map((v, i) => (
        <Animated.View key={i} style={[s.corner, { marginLeft: i === 0 || i === 3 ? -REACH : REACH - SIZE, marginTop: i < 2 ? -REACH : REACH - SIZE, transform: v.getTranslateTransform() }]}>
          <Svg width={SIZE} height={SIZE}>
            <Path d={SHAPES[i]} stroke={color} strokeWidth={5} strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

const spot = (p: Point) => ({ x: p.x, y: p.y });

/** The corners stay put on screen even when the passport is upside down: top left first, clockwise. */
function ordered(q: Quad): Quad {
  const start = q.reduce((best, p, i) => (p.x + p.y < (q[best]?.x ?? 0) + (q[best]?.y ?? 0) ? i : best), 0);
  return [0, 1, 2, 3].map((i) => q[(start + i) % 4]) as Quad;
}

const s = StyleSheet.create({ corner: { position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE } });
