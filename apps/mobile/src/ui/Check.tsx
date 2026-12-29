import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, space, TAP } from "~/theme/tokens";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** A box to tick. The whole line is the target. */
export function Check({ on, onChange, label, children, wrong }: { on: boolean; onChange: (on: boolean) => void; label: string; children?: ReactNode; wrong?: boolean }) {
  return (
    <Press
      give={0.99}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => {
        haptic.tick();
        onChange(!on);
      }}
      style={styles.row}
    >
      <View style={[styles.box, on && styles.on, wrong && !on && styles.wrong]}>{on ? <Icon name="check" size={14} color={color.cream} stroke={2.6} /> : null}</View>
      <View style={styles.words}>{children ?? <Txt as="small">{label}</Txt>}</View>
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: TAP },
  box: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.75, borderColor: color.inkMuted, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  on: { backgroundColor: color.ink, borderColor: color.ink },
  wrong: { borderColor: color.action },
  // Shrink, not flex: in a row only as wide as its content (centred on sign-in), flex: 1 left the label no width at all.
  words: { flexShrink: 1 },
});
