import { useCallback, useEffect } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { FadeInDown, FadeOutDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { createStore } from "~/lib/store";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Press } from "./Press";
import { Txt } from "./Txt";

interface Note {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

const noteStore = createStore<Note | null>(null);
let count = 0;

/** One short line at the bottom. With an action, like Undo, it stays longer. */
export function toast(text: string, action?: Note["action"]) {
  noteStore.set({ id: ++count, text, action });
  AccessibilityInfo.announceForAccessibility(action ? `${text}. ${action.label} is available.` : text);
}

export function ToastHost() {
  const note = noteStore.useValue();
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => noteStore.set((now) => (now?.id === note.id ? null : now)), note.action ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [note]);
  if (!note) return null;
  return <Toast key={note.id} note={note} bottom={bottom} />;
}

const BACK = { mass: 1, stiffness: 380, damping: 30 };

/** Tap it, swipe it sideways or pull it down to put it away. */
function Toast({ note, bottom }: { note: Note; bottom: number }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const away = useCallback(() => noteStore.set((now) => (now?.id === note.id ? null : now)), [note.id]);

  const drag = usePanGesture({
    minDistance: 8,
    onUpdate: (e) => {
      "worklet";
      x.set(e.translationX);
      // Down follows the finger; up only gives a little.
      y.set(e.translationY > 0 ? e.translationY : e.translationY * 0.15);
    },
    onDeactivate: (e) => {
      "worklet";
      const gone = (finished?: boolean) => {
        "worklet";
        if (finished) scheduleOnRN(away);
      };
      if (Math.abs(e.translationX) > 80 || Math.abs(e.velocityX) > 800) {
        x.set(withTiming(Math.sign(e.translationX || e.velocityX) * width, { duration: 160 }, gone));
      } else if (e.translationY > 32 || e.velocityY > 600) {
        y.set(withTiming(180, { duration: 160 }, gone));
      } else {
        x.set(withSpring(0, BACK));
        y.set(withSpring(0, BACK));
      }
    },
  });
  const moving = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(0.9, Math.abs(x.get()) / (width * 0.6) + Math.max(0, y.get()) / 140),
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
        exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)}
        style={[styles.toast, { bottom: bottom + 92 }, moving]}
      >
        <Pressable onPress={away} accessibilityRole="button" accessibilityHint="Closes this message" style={styles.text}>
          <Txt as="label" tone="cream">
            {note.text}
          </Txt>
        </Pressable>
        {note.action ? (
          <Press
            onPress={() => {
              note.action?.run();
              noteStore.set(null);
            }}
            style={styles.action}
          >
            <Txt as="label" style={{ color: color.rose }}>
              {note.action.label}
            </Txt>
          </Press>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  toast: { position: "absolute", left: space.gutter, right: space.gutter, minHeight: 56, borderRadius: radius.field, backgroundColor: color.ink, boxShadow: "0 0 0 3px rgba(255, 253, 249, 0.9), 0 10px 24px -8px rgba(28, 27, 33, 0.45)", flexDirection: "row", alignItems: "center", paddingLeft: space.l, paddingRight: space.s },
  text: { flex: 1, minHeight: TAP, justifyContent: "center", paddingVertical: space.m },
  action: { minHeight: TAP, minWidth: TAP, paddingHorizontal: space.m, alignItems: "center", justifyContent: "center" },
});
