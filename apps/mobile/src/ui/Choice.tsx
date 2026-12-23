import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** One of a few. The whole row is the target, and the picked one takes the colour. */
export function Choice({ on, onPick, title, detail, right }: { on: boolean; onPick: () => void; title: string; detail: string; right: ReactNode }) {
  return (
    <Press
      give={0.985}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={() => {
        if (on) return;
        haptic.tick();
        onPick();
      }}
      style={[styles.row, on && styles.on]}
    >
      <View style={[styles.dot, on && styles.dotOn]} />
      <View style={styles.words}>
        <Txt as="strong">{title}</Txt>
        <Txt as="small" tone={on ? "soft" : "muted"}>
          {detail}
        </Txt>
      </View>
      {typeof right === "string" ? <Txt as="label">{right}</Txt> : right}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 68, paddingHorizontal: space.m, paddingVertical: space.m, borderRadius: radius.field },
  on: { backgroundColor: color.sky },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.inkMuted },
  dotOn: { borderWidth: 7, borderColor: color.ink, backgroundColor: color.surface },
  words: { flex: 1 },
});
