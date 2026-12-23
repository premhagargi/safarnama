import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "./Press";
import { Txt } from "./Txt";

/** Pick one of a few short words, all in view. */
export function Pills<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Txt as="label" style={styles.label}>
        {label}
      </Txt>
      <View style={styles.row}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Press
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                if (on) return;
                haptic.tick();
                onChange(o.value);
              }}
              style={[styles.pill, on && styles.on]}
            >
              <Txt as="smallStrong" tone={on ? "cream" : "soft"}>
                {o.label}
              </Txt>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: space.s },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  pill: { minHeight: 48, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: color.ink },
});
