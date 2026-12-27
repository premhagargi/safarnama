import { onlineManager } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, radius, space } from "~/theme/tokens";
import { Txt } from "./Txt";

const OFF = "You’re offline. What’s on this phone still opens.";
const BACK = "You’re back online.";

const subscribe = (listener: () => void) => onlineManager.subscribe(() => listener());
const isOnline = () => onlineManager.isOnline();

/** Whether the phone has a connection, as the app's data layer sees it. */
export const useOnline = () => useSyncExternalStore(subscribe, isOnline, isOnline);

/**
 * A small note under the top bar while there is no signal: what is on the phone still opens,
 * and everything loads again by itself once the signal is back. Taps go through it.
 */
export function OfflineNote() {
  const online = useOnline();
  const { top } = useSafeAreaInsets();
  const [back, setBack] = useState(false);
  const was = useRef(online);

  useEffect(() => {
    if (was.current === online) return;
    was.current = online;
    AccessibilityInfo.announceForAccessibility(online ? BACK : OFF);
    setBack(online);
    if (!online) return;
    const timer = setTimeout(() => setBack(false), 1800);
    return () => clearTimeout(timer);
  }, [online]);

  if (online && !back) return null;
  return (
    <Animated.View
      key={online ? "back" : "off"}
      pointerEvents="none"
      entering={FadeInUp.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutUp.duration(160).reduceMotion(ReduceMotion.System)}
      style={[styles.place, { top: top + 64 }]}
    >
      <View style={[styles.note, { backgroundColor: online ? color.sage : color.honey }]}>
        <Txt as="smallStrong" numberOfLines={2} maxFontSizeMultiplier={1.4} style={styles.text}>
          {online ? BACK : OFF}
        </Txt>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: space.gutter, right: space.gutter, alignItems: "center" },
  note: { maxWidth: 360, minHeight: 36, borderRadius: radius.pill, paddingHorizontal: space.l, paddingVertical: space.s, justifyContent: "center", boxShadow: "0 6px 18px -8px rgba(28, 27, 33, 0.35)" },
  text: { color: color.ink, textAlign: "center" },
});
