import { router, useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, StyleSheet, useWindowDimensions, type HostInstance, type StyleProp, type TextProps, type ViewProps, type ViewStyle } from "react-native";
import { useNativeGesture, usePanGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { FADE, RETURN, TRAVEL } from "~/theme/motion";
import { color, type, type TypeName } from "~/theme/tokens";
import { growth, ON_PHOTO } from "~/ui/Txt";
import { between, pose, shouldClose, type Box } from "./math";
import { away, boxOf, flying, landed, type Flight, type Part } from "./source";

interface Morph {
  flight: Flight | null;
  /** 0 = the guest is still looking at the card, 1 = this screen is settled. */
  t: SharedValue<number>;
  scroll: SharedValue<number>;
  close: () => void;
  /** The photo is on screen here, so the card can let go of it. */
  ready: () => void;
}

const MorphContext = createContext<Morph | null>(null);

export function useMorph(): Morph {
  const morph = useContext(MorphContext);
  if (!morph) throw new Error("A morph part needs a <MorphScreen> around it");
  return morph;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
  // The card shows its own parts again under the ones that just landed on it.
  requestAnimationFrame(() => away.set(null));
}

/** A screen that opens out of a card, and folds back into it. */
export function MorphScreen({ ground = color.surface, children }: { /** The page’s own colour. */ ground?: string; children: ReactNode }) {
  const calm = useReducedMotion();
  const [taken] = useState(flying);
  const flight = calm ? null : taken;
  useEffect(() => landed(taken), [taken]);
  const t = useSharedValue(0);
  const scroll = useSharedValue(0);
  const leaving = useRef(false);
  const started = useRef(false);

  const ready = useCallback(() => {
    if (started.current) return;
    started.current = true;
    if (flight) away.set(flight.source);
    t.set(calm ? withTiming(1, FADE) : withSpring(1, TRAVEL));
  }, [calm, flight, t]);

  useEffect(() => {
    // Nothing moves until the photo is drawn here, or the card would blink. A slow photo doesn't hold the guest up.
    const timer = setTimeout(ready, flight ? 140 : 0);
    return () => {
      clearTimeout(timer);
      // Taken off some other way, like a link that replaced the screen.
      if (flight && away.get() === flight.source) away.set(null);
    };
  }, [flight, ready]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    // Another card may have been opened from this screen since, and taken this over.
    if (flight) away.set(flight.source);
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(leave);
    };
    t.set(calm ? withTiming(0, FADE, done) : withSpring(0, RETURN, done));
  }, [calm, flight, t]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close])
  );

  return (
    <MorphContext.Provider value={{ flight, t, scroll, close, ready }}>
      <Backdrop ground={ground} />
      {children}
    </MorphContext.Provider>
  );
}

/** The new page's own background. The list fades out behind the parts that stay. */
function Backdrop({ ground }: { ground: string }) {
  const { t } = useMorph();
  const style = useAnimatedStyle(() => ({ opacity: between(t.get(), 0, 0.32) }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ground }, style]} />;
}

function useLanding(part: Part, fixed: boolean, during: readonly [number, number], startScale: (from: Box, to: Box) => number) {
  const { flight, t, scroll } = useMorph();
  const ref = useRef<HostInstance>(null);
  const to = useSharedValue<Box | null>(null);
  const from = flight?.parts[part] ?? null;
  useLayoutEffect(() => {
    to.set(boxOf(ref.current));
  }, [to]);
  const box = from?.box;
  const source = flight?.source ?? null;
  const style = useAnimatedStyle(() => {
    const now = t.get();
    if (!box) return { opacity: between(now, 0.5, 1), transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    const place = to.get();
    // Unseen until it can sit exactly over the card.
    if (!place || (now === 0 && away.get() !== source)) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    const p = pose(between(now, during[0], during[1]), box, place, startScale(box, place), fixed ? 0 : scroll.get());
    return { opacity: 1, transform: [{ translateX: p.translateX }, { translateY: p.translateY }, { scale: p.scale }] };
  });
  return { ref, from, to, style };
}

const WHOLE = [0, 1] as const;

const byWidth = (from: Box, to: Box) => {
  "worklet";
  return from.width / to.width;
};

/** The photo, landing. Its corners go from the card's to `radius`, counted against the scale so they look right all the way. */
export function ToPhoto({ radius = 0, style, children }: { radius?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { t } = useMorph();
  const { ref, from, to, style: moving } = useLanding("photo", false, WHOLE, byWidth);
  const start = from?.look.radius ?? radius;
  const box = from?.box;
  const stays = from?.look.soft === true;
  const corners = useAnimatedStyle(() => {
    const now = t.get();
    const place = to.get();
    const k0 = box && place ? box.width / place.width : 1;
    const k = k0 + (1 - k0) * now;
    return { borderRadius: (start + (radius - start) * now) / k };
  });
  // Over the very same photo, this one can fade in without being seen to.
  const cover = useAnimatedStyle(() => (stays ? { opacity: between(t.get(), 0, 0.3) } : {}));
  return (
    <Animated.View ref={ref} collapsable={false} style={[styles.corner, styles.clip, style, corners, moving, cover]}>
      {children}
    </Animated.View>
  );
}

/**
 * A line of text, landing. `fixed` is for parts outside the scrolling page, like the price bar.
 * `during` is the stretch of the move it travels in. A line that crosses the screen goes in the gap between the
 * list leaving and the page arriving, so it never runs over other words.
 */
export function ToText({ part, as, ink, fixed = false, during = WHOLE, style, children, ...text }: { part: Part; as: TypeName; ink: string; fixed?: boolean; during?: readonly [number, number]; style?: StyleProp<ViewStyle> } & Omit<TextProps, "style">) {
  const { t, flight } = useMorph();
  const size = type[as].fontSize;
  const from = flight?.parts[part]?.look;
  const k0 = (from?.fontSize ?? size) / size;
  const { ref, style: moving } = useLanding(part, fixed, during, () => {
    "worklet";
    return k0;
  });
  const startInk = from?.color ?? ink;
  // The colour changes over a short stretch, where the words cross from the page to the photo or back.
  const [a, b] = fixed ? [during[0], during[0] + 0.1] : [0.22, 0.42];
  const inked = useAnimatedStyle(() => ({ color: interpolateColor(t.get(), [a, b], [startInk, ink]) }));
  return (
    <Animated.View ref={ref} collapsable={false} style={[styles.corner, styles.hug, style, moving]}>
      <Animated.Text maxFontSizeMultiplier={growth(as)} numberOfLines={1} {...text} style={[type[as], ink === color.cream && ON_PHOTO, inked]}>
        {children}
      </Animated.Text>
    </Animated.View>
  );
}

/** What is new on this screen. It rises a little into place once the shared parts are on their way. */
export function Arrive({ after = 0.5, rise = 22, style, children, ...rest }: { after?: number; rise?: number; style?: StyleProp<ViewStyle>; children: ReactNode } & Pick<ViewProps, "pointerEvents" | "onLayout">) {
  const { t } = useMorph();
  const coming = useAnimatedStyle(() => {
    const k = between(t.get(), after, 1);
    return { opacity: k, transform: [{ translateY: (1 - k) * rise }] };
  });
  return (
    <Animated.View {...rest} style={[style, coming]}>
      {children}
    </Animated.View>
  );
}

/**
 * Drag to go back: from the left edge, or down when the page is at its top.
 * The finger holds the same 0 to 1 the tap plays, so the guest can look back at
 * the list and change their mind.
 */
export function useDragBack() {
  const { t, scroll, close } = useMorph();
  const { width, height } = useWindowDimensions();
  const calm = useReducedMotion();
  const page = useNativeGesture();
  const reach = height * 0.7;
  const fromTop = useSharedValue(false);
  const settle = () => {
    "worklet";
    t.set(calm ? withTiming(1, FADE) : withSpring(1, TRAVEL));
  };
  const edge = usePanGesture({
    hitSlop: { left: 0, width: 28 },
    activeOffsetX: 12,
    failOffsetY: [-16, 16],
    onUpdate: (e) => {
      "worklet";
      t.set(1 - Math.min(0.9, Math.max(0, e.translationX) / (width * 1.1)));
    },
    onDeactivate: (e) => {
      "worklet";
      if (shouldClose(e.translationX, e.velocityX, width)) scheduleOnRN(close);
      else settle();
    },
  });
  const down = usePanGesture({
    activeOffsetY: 14,
    failOffsetX: [-14, 14],
    simultaneousWith: page,
    onActivate: () => {
      "worklet";
      fromTop.set(scroll.get() <= 1);
    },
    onUpdate: (e) => {
      "worklet";
      if (fromTop.get()) t.set(1 - Math.min(0.9, Math.max(0, e.translationY) / reach));
    },
    onDeactivate: (e) => {
      "worklet";
      if (!fromTop.get()) return;
      if (shouldClose(e.translationY, e.velocityY, reach)) scheduleOnRN(close);
      else settle();
    },
  });
  return { page: useSimultaneousGestures(page, down), edge };
}

const styles = StyleSheet.create({
  corner: { transformOrigin: "top left" },
  clip: { overflow: "hidden" },
  hug: { alignSelf: "flex-start" },
});
