import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { FADE } from "~/theme/motion";
import { color, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Pop } from "~/ui/Pop";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { barShapeStore, barStore } from "./bar/choice";
import { ACCOUNT, EXPLORE, placeFor } from "./bar/places";
import { FIXED, PILL, useBarHeight, useBarLift } from "./bar/room";

const EDGE = 5;
const SLIDE = { mass: 1, stiffness: 320, damping: 30 };

/**
 * A pill that floats over the page. The soft shape behind the chosen tab slides
 * to the next one, and the whole pill steps aside while someone types.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const lift = useBarLift();
  const height = useBarHeight();
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const calm = useReducedMotion();
  const keyboard = useReanimatedKeyboardAnimation();
  const chosen = barStore.useValue();
  const fixed = barShapeStore.useValue() === "fixed";
  const shown = [EXPLORE.route, ...chosen, ACCOUNT.route].flatMap((name) => {
    const route = state.routes.find((r) => r.name === name);
    const place = placeFor(name);
    return route && place ? [{ route, place }] : [];
  });
  const hereKey = state.routes[state.index]?.key;
  const at = shown.findIndex((s) => s.route.key === hereKey);

  const wide = fixed ? width : Math.min(width - space.l * 2, 440);
  const slot = (wide - EDGE * 2) / shown.length;
  const x = useSharedValue(Math.max(at, 0) * slot);
  const on = useSharedValue(at < 0 ? 0 : 1);
  useEffect(() => {
    on.set(withTiming(at < 0 ? 0 : 1, FADE));
    if (at < 0) return;
    x.set(calm ? at * slot : withSpring(at * slot, SLIDE));
  }, [at, slot, calm, on, x]);
  const marker = useAnimatedStyle(() => ({ opacity: on.get(), transform: [{ translateX: x.get() }] }));
  const aside = useAnimatedStyle(() => ({ opacity: 1 - keyboard.progress.get(), transform: [{ translateY: keyboard.progress.get() * height }] }));

  return (
    <Animated.View style={[styles.hold, { bottom: lift }, aside]} pointerEvents="box-none">
      <View style={fixed ? [styles.fixed, { width: wide, height: FIXED + bottom, paddingBottom: bottom + EDGE }] : [styles.pill, { width: wide }]} accessibilityRole="tablist">
        <Animated.View style={[fixed ? styles.fixedMarker : styles.marker, { width: slot }, marker]} pointerEvents="none" />
        {shown.map(({ route, place }, i) => {
          const here = route.key === hereKey;
          const ink = here ? color.action : color.inkSoft;
          const press = () => {
            // Off with the finger, not once the page behind it is built.
            if (!here && !calm) x.set(withSpring(i * slot, SLIDE));
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (event.defaultPrevented) x.set(withSpring(Math.max(at, 0) * slot, SLIDE));
            else if (!here) navigateToTab(route.key);
          };
          return (
            <Press key={route.key} onPress={press} give={0.92} accessibilityRole="tab" accessibilityLabel={place.title} accessibilityState={{ selected: here }} style={styles.tab}>
              <Pop on={here}>
                <Icon name={place.icon} size={20} color={ink} filled={here} />
              </Pop>
              <Txt as="tab" numberOfLines={1} style={{ color: ink }}>
                {place.title}
              </Txt>
            </Press>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hold: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  pill: { height: PILL, flexDirection: "row", padding: EDGE, borderRadius: PILL / 2, backgroundColor: "rgba(255, 253, 249, 0.97)", borderWidth: 1, borderColor: "rgba(224, 210, 192, 0.8)", boxShadow: "0 14px 30px -8px rgba(39, 38, 45, 0.32), 0 2px 6px rgba(39, 38, 45, 0.08)" },
  marker: { position: "absolute", left: EDGE - 1, top: EDGE - 1, bottom: EDGE - 1, borderRadius: PILL / 2, backgroundColor: "#f8e4e0" },
  // Fixed to the bottom edge, as most apps do. It fills the gesture strip under it.
  fixed: { flexDirection: "row", paddingHorizontal: EDGE, paddingTop: EDGE, backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  // A soft shape behind the chosen tab, kept inside the bar's own height.
  fixedMarker: { position: "absolute", left: EDGE, top: EDGE, height: FIXED - EDGE * 2, borderRadius: 16, backgroundColor: "#f8e4e0" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
});
