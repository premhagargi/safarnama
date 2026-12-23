import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, radius, TAP } from "~/theme/tokens";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** One less, one more. A screen reader gets a single control it can swipe up and down on. */
export function Stepper({ value, min = 1, max, onChange, label }: { value: number; min?: number; max: number; onChange: (n: number) => void; label: string }) {
  const to = (n: number) => {
    if (n < min || n > max) return;
    haptic.tick();
    onChange(n);
  };
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => to(value + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
    >
      <Press onPress={() => to(value - 1)} disabled={value <= min} faded={value <= min} give={0.9} accessibilityLabel="One less" style={styles.round}>
        <Icon name="minus" size={20} color={color.ink} />
      </Press>
      <Txt as="heading" maxFontSizeMultiplier={1.3} style={styles.value}>
        {value}
      </Txt>
      <Press onPress={() => to(value + 1)} disabled={value >= max} faded={value >= max} give={0.9} accessibilityLabel="One more" style={styles.round}>
        <Icon name="plus" size={20} color={color.ink} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  round: { width: TAP, height: TAP, borderRadius: radius.pill, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  value: { width: 52, textAlign: "center", fontVariant: ["tabular-nums"] },
});
