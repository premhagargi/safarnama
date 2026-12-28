import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useCatalogue } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { monthName } from "~/lib/trips";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { filterCount, PLAIN, SORTS, STYLES, type Kind, type ListFilter } from "./filter";
import { filterStore } from "./store";

/** Filters, then the choices that are on as chips that come off with a tap. */
export function FilterBar({ kind }: { kind: Kind }) {
  const store = filterStore(kind);
  const f = store.useValue();
  const { data } = useCatalogue();
  const on = filterCount(f);
  const off = (next: Partial<ListFilter>) => () => {
    haptic.tick();
    store.set((now) => ({ ...now, ...next }));
  };
  const chips: { label: string; off: Partial<ListFilter> }[] = [];
  if (f.style !== "all") chips.push({ label: STYLES.find((s) => s.value === f.style)?.label ?? "", off: { style: "all" } });
  if (f.city) chips.push({ label: `From ${data?.origins.find((o) => o.slug === f.city)?.name ?? ""}`, off: { city: null } });
  if (f.month) chips.push({ label: monthName(f.month), off: { month: null } });
  if (f.length !== "all") chips.push({ label: f.length === "short" ? "Up to 4 days" : "5 days or more", off: { length: "all" } });
  if (f.pace !== "all") chips.push({ label: `${f.pace} pace`, off: { pace: "all" } });
  if (f.people > 1) chips.push({ label: `${f.people} people`, off: { people: 1 } });
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.strip} contentContainerStyle={styles.row}>
      <Press onPress={() => router.push({ pathname: "/filter/[kind]", params: { kind } })} accessibilityLabel={on ? `Filters, ${on} on` : "Filters"} style={[styles.chip, styles.filters, on > 0 && styles.filtersOn]}>
        <Icon name="filters" size={18} color={on ? color.action : color.ink} />
        <Txt as="label" tone={on ? "action" : "ink"}>
          Filters
        </Txt>
        {on ? (
          <View style={styles.count}>
            <Txt as="tab" tone="cream">
              {on}
            </Txt>
          </View>
        ) : null}
      </Press>
      {chips.map(({ label, off: next }) => (
        <Animated.View key={label} entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} layout={LinearTransition.duration(200)}>
          <Press onPress={off(next)} accessibilityLabel={`${label}. Take it off`} style={styles.chip}>
            <Txt as="label">{label}</Txt>
            <Icon name="close" size={15} color={color.inkMuted} />
          </Press>
        </Animated.View>
      ))}
      {on > 1 ? (
        <Press onPress={off({ ...PLAIN, q: f.q, sort: f.sort })} style={[styles.chip, styles.bare]}>
          <Txt as="label" tone="action">
            Clear all
          </Txt>
        </Press>
      ) : null}
      <Press onPress={() => router.push({ pathname: "/filter/[kind]", params: { kind, part: "sort" } })} accessibilityLabel={`Sorted by ${SORTS.find((s) => s.value === f.sort)?.label}. Change`} style={styles.chip}>
        <Txt as="label">{SORTS.find((s) => s.value === f.sort)?.label}</Txt>
        <Icon name="chevronDown" size={16} color={color.inkMuted} />
      </Press>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0 },
  row: { paddingHorizontal: space.gutter, gap: space.s, alignItems: "center" },
  chip: { height: 44, flexDirection: "row", alignItems: "center", gap: space.s, paddingHorizontal: space.l, borderRadius: radius.pill, borderWidth: 1, borderColor: color.paperLine, backgroundColor: color.surface },
  filters: { borderColor: "#cdbfae" },
  filtersOn: { borderColor: color.action, backgroundColor: "#fdf0ec" },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: color.action, alignItems: "center", justifyContent: "center" },
  bare: { borderWidth: 0, backgroundColor: "transparent", paddingHorizontal: space.s },
});
