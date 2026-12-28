import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { between } from "~/morph/math";
import { OnTop } from "~/ui/OnTop";
import { Txt } from "~/ui/Txt";
import { PICTURES, art, dropArt, type Art } from "./art";
import { COVER, DEPTH, HOLD, LAND, PATIENCE, TRAVEL, nearer, windowStore, type Opening } from "./window";

/** Sits above everything, and draws nothing until someone signs in. */
export function WindowHost() {
  const opening = windowStore.useValue();
  return opening ? (
    <OnTop>
      <CabinWindow key={opening.id} opening={opening} />
    </OnTop>
  ) : null;
}

const close = (opening: Opening) => windowStore.set((now) => (now?.id === opening.id ? null : now));

/** Going through: picks up speed from the drift, and never past the wall. */
const FORWARD = { mass: 1, stiffness: 42, damping: 13, overshootClamping: true } as const;
/** Pushed up by hand: quick, knocks against the top, and settles. */
const SHADE = { mass: 1, stiffness: 130, damping: 12.5 } as const;
/** How far the shade travels, in window widths. A little of it stays in view at the top, as it does on a plane. */
const UP = 1.11;
/** Already moving while the cabin fades in, so there is no wait before the zoom. */
const HEAD_START = 0.03;
/** Then a slow drift closer while the shade goes up and there's something to look at, before going through. */
const LOOK = { to: 0.27, takes: 640 } as const;

/**
 * A seat by the window. The shade goes up, daylight comes into the cabin, and
 * we go through the window into the app. Wall, frame, shade, glass, cloud, wing
 * and sky are separate pictures at their own distances, and one eye moving
 * forward sizes them all. Only moves, sizes and fades, so any phone keeps up.
 */
function CabinWindow({ opening }: { opening: Opening }) {
  const { width: W, height: H } = useWindowDimensions();
  const calm = useReducedMotion();
  const seen = useSharedValue(0);
  const lean = useSharedValue(0);
  const lift = useSharedValue(calm ? 1 : 0);
  const land = useSharedValue(0);
  const time = useSharedValue(0);

  const { u, cy } = useMemo(() => {
    // The pictures are 2.5 by 4.4 windows, so this is also the smallest that still covers a tall phone.
    const wide = Math.max(Math.min(W * 0.56, H * 0.31), W / 2.46, (H * 0.55) / 2.17);
    return { u: Math.round(wide), cy: Math.round(H * 0.45) };
  }, [W, H]);

  // Nothing shows until every picture can be drawn, so the page never peeks through a missing one.
  const drawn = useRef(new Set<Art>());
  const [ready, setAll] = useState(false);
  const onDrawn = useCallback((name: Art) => {
    drawn.current.add(name);
    if (drawn.current.size === PICTURES) setAll(true);
  }, []);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility("You’re signed in");
    return dropArt;
  }, []);
  useEffect(() => {
    if (ready) return;
    // A phone too busy to open them goes straight to the app.
    const t = setTimeout(() => {
      opening.covered();
      close(opening);
    }, PATIENCE);
    return () => clearTimeout(t);
  }, [ready, opening]);

  useEffect(() => {
    if (!ready) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (run: () => void, wait: number) => void timers.push(setTimeout(run, wait));
    seen.set(withTiming(1, { duration: COVER }));
    if (!calm) lean.set(withTiming(HEAD_START, { duration: COVER + 40, easing: Easing.in(Easing.quad) }));
    later(() => {
      // First the movement, which runs on its own thread, then the page behind changes while it can't be seen.
      if (calm) later(() => seen.set(withTiming(0, { duration: COVER })), HOLD);
      else {
        lift.set(withSpring(1, SHADE));
        lean.set(withSequence(withTiming(LOOK.to, { duration: LOOK.takes, easing: Easing.linear }), withSpring(1, { ...FORWARD, velocity: 0.5 })));
        time.set(withTiming(1, { duration: LAND.gone, easing: Easing.linear }));
        land.set(withDelay(LAND.at, withTiming(1, { duration: LAND.takes, easing: Easing.out(Easing.quad) })));
      }
      opening.covered();
      // A timer, not the animation's own end, so a phone that skips animations still lets the guest in.
      later(() => close(opening), calm ? HOLD + COVER + 60 : LAND.gone);
    }, COVER + 20);
    return () => timers.forEach(clearTimeout);
  }, [ready, calm, land, lean, lift, opening, seen, time]);

  const z = useDerivedValue(() => lean.get() * TRAVEL);
  // Daylight follows the shade, and a knock at the top doesn't make it flicker.
  const day = useDerivedValue(() => between(lift.get(), 0.05, 0.95));

  const all = useAnimatedStyle(() => ({ opacity: seen.get() }));
  const outside = useAnimatedStyle(() => ({ opacity: 1 - between(land.get(), 0, 0.45) }));
  const cabin = useAnimatedStyle(() => ({ opacity: 1 - between(nearer(DEPTH.wall, z.get()), 4.6, 6.4) }));
  const lit = useAnimatedStyle(() => ({ opacity: day.get() }));
  const soft = useAnimatedStyle(() => ({ opacity: between(nearer(DEPTH.wall, z.get()), 1.35, 2.3) }));
  const shade = useAnimatedStyle(() => ({ transform: [{ translateY: -(lift.get() * UP + lean.get() * 0.26) * u }] }));
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: -time.get() * u * 0.05 }] }));
  const wispOn = useAnimatedStyle(() => ({ opacity: between(nearer(DEPTH.wall, z.get()), 1.2, 2.6), transform: [{ translateY: (1 - lean.get()) * u * 0.5 }] }));
  const glassOn = useAnimatedStyle(() => ({ opacity: day.get() * (1 - between(nearer(DEPTH.wall, z.get()), 2.2, 4)) }));
  // Light spills round the opening as the shade lifts, then fills the view as we go through.
  const glow = useAnimatedStyle(() => {
    const near = nearer(DEPTH.reveal, z.get());
    return { opacity: (0.2 * day.get() + 0.8 * between(near, 2.2, 5)) * (1 - between(land.get(), 0.3, 1)), transform: [{ scale: 1 + between(near, 1, 6) * 2.4 }] };
  });

  const mid = { W, cy, u, z };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.clip, all]} accessible accessibilityRole="image" accessibilityLabel="You’re signed in. An aeroplane window opening on the sky">
      <Animated.View style={[StyleSheet.absoluteFill, outside]}>
        <Layer {...mid} w={2.62} h={4.86} depth={DEPTH.sky}>
          <Pic name="sky" onDrawn={onDrawn} style={drift} />
        </Layer>
        <Layer {...mid} w={2.5} h={4.63} depth={DEPTH.wing}>
          <Pic name="wing" onDrawn={onDrawn} />
        </Layer>
        <Layer {...mid} w={2.5} h={4.6} depth={DEPTH.wisp}>
          <Pic name="wisp" onDrawn={onDrawn} style={wispOn} />
        </Layer>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, cabin]}>
        <Layer {...mid} w={1} h={1.42} depth={DEPTH.glass}>
          <Pic name="glass" onDrawn={onDrawn} style={glassOn} />
        </Layer>
        {/* Goes up behind the wall, so it needs no edge of its own. */}
        <Layer {...mid} w={1.1} h={1.6} depth={DEPTH.shade}>
          <Pic name="shade" onDrawn={onDrawn} style={shade} />
        </Layer>
        <Layer {...mid} w={1.5} h={1.9} depth={DEPTH.reveal}>
          <Pic name="revealDim" onDrawn={onDrawn} />
          <Pic name="revealLit" onDrawn={onDrawn} style={lit} />
        </Layer>
        <Layer {...mid} w={2.5} h={4.4} depth={DEPTH.wall}>
          <Pic name="wallDim" onDrawn={onDrawn} />
          <Pic name="wallLit" onDrawn={onDrawn} style={lit} />
          <Pic name="wallSoft" onDrawn={onDrawn} style={soft} />
          {/* On the wall, so it goes by with it. */}
          <View style={[styles.words, { top: u * 3.5 }]}>
            <Txt as="title" tone="onAction" maxFontSizeMultiplier={1.3}>
              You’re signed in
            </Txt>
          </View>
        </Layer>
      </Animated.View>
      <Animated.View style={[{ position: "absolute", left: W / 2 - u * 1.7, top: cy - u * 1.7, width: u * 3.4, height: u * 3.4 }, glow]}>
        <Pic name="glow" onDrawn={onDrawn} />
      </Animated.View>
    </Animated.View>
  );
}

interface LayerProps {
  W: number;
  cy: number;
  /** One window width, in points. */
  u: number;
  z: SharedValue<number>;
  w: number;
  h: number;
  depth: number;
  children: ReactNode;
}

/** Something flat at its own distance, centred on the window. */
function Layer({ W, cy, u, z, w, h, depth, children }: LayerProps) {
  const size = useAnimatedStyle(() => ({ transform: [{ scale: nearer(depth, z.get()) }] }));
  return (
    <Animated.View testID="layer" style={[{ position: "absolute", left: W / 2 - (w * u) / 2, top: cy - (h * u) / 2, width: w * u, height: h * u }, size]}>
      {children}
    </Animated.View>
  );
}

function Pic({ name, onDrawn, style }: { name: Art; onDrawn: (name: Art) => void; style?: ComponentProps<typeof Animated.View>["style"] }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Image source={art(name)} contentFit="fill" transition={0} cachePolicy="memory" onDisplay={() => onDrawn(name)} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  words: { position: "absolute", left: 0, right: 0, alignItems: "center" },
});
