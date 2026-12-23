import { useEffect } from "react";
import { AccessibilityInfo, StyleSheet } from "react-native";
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  return (
    <Animated.View
      key={note.id}
      entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)}
      style={[styles.toast, { bottom: bottom + 84 }]}
    >
      <Txt as="label" tone="cream" style={styles.text}>
        {note.text}
      </Txt>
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
  );
}

const styles = StyleSheet.create({
  toast: { position: "absolute", left: space.gutter, right: space.gutter, minHeight: 56, borderRadius: radius.field, backgroundColor: color.ink, boxShadow: "0 0 0 3px rgba(255, 253, 249, 0.9), 0 10px 24px -8px rgba(28, 27, 33, 0.45)", flexDirection: "row", alignItems: "center", paddingLeft: space.l, paddingRight: space.s },
  text: { flex: 1, paddingVertical: space.m },
  action: { minHeight: TAP, minWidth: TAP, paddingHorizontal: space.m, alignItems: "center", justifyContent: "center" },
});
