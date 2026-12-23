import { ScrollView, StyleSheet } from "react-native";
import { haptic } from "~/lib/haptics";
import { monthName, type Filter } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

const WHERE: { value: Filter["where"]; label: string }[] = [
  { value: "india", label: "In India" },
  { value: "abroad", label: "Abroad" },
];

/** Two questions people ask first: near or far, and when. Tapping a chosen one again clears it. */
export function Filters({ filter, months, onChange }: { filter: Filter; months: string[]; onChange: (next: Filter) => void }) {
  const set = (next: Partial<Filter>) => {
    haptic.tick();
    onChange({ ...filter, ...next });
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.strip}>
      {WHERE.map((w) => (
        <Chip key={w.value} label={w.label} on={filter.where === w.value} onPress={() => set({ where: filter.where === w.value ? "all" : w.value })} />
      ))}
      {months.map((m) => (
        <Chip key={m} label={monthName(m)} on={filter.month === m} onPress={() => set({ month: filter.month === m ? null : m })} />
      ))}
    </ScrollView>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityState={{ selected: on }} style={[styles.chip, on && styles.on]}>
      <Txt as="label" tone={on ? "cream" : "ink"}>
        {label}
      </Txt>
    </Press>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0, marginTop: space.xs },
  row: { paddingHorizontal: space.gutter, gap: space.s },
  chip: { height: 44, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: color.ink },
});
