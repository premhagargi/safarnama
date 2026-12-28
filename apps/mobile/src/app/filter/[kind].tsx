import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { listed, openMonths, PLAIN, SORTS, STYLES, type Kind, type ListFilter } from "~/features/list/filter";
import { filterStore, isKind } from "~/features/list/store";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { haptic } from "~/lib/haptics";
import { useCity } from "~/lib/prefs";
import { monthName } from "~/lib/trips";
import { space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Pills } from "~/ui/Pills";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Stepper } from "~/ui/Stepper";
import { Txt } from "~/ui/Txt";

export default function FilterScreen() {
  const { kind: raw, part } = useLocalSearchParams<{ kind: string; part?: string }>();
  const kind = isKind(raw) ? raw : "all";
  return <Sheet title={part === "sort" ? "Sort by" : "Filters"}>{part === "sort" ? <SortBy kind={kind} /> : <Filters kind={kind} />}</Sheet>;
}

function SortBy({ kind }: { kind: Kind }) {
  const { close } = useSheet();
  const store = filterStore(kind);
  const { sort } = store.useValue();
  return (
    <View style={styles.body}>
      <Pills
        label="Show first"
        options={SORTS}
        value={sort}
        onChange={(next) => {
          store.set((f) => ({ ...f, sort: next }));
          close();
        }}
      />
    </View>
  );
}

function Filters({ kind }: { kind: Kind }) {
  const { close } = useSheet();
  const store = filterStore(kind);
  const f = store.useValue();
  const { data } = useCatalogue();
  const live = useLive();
  const mine = useCity();
  const trips = data?.trips ?? [];
  const months = openMonths(trips, kind, mine, live);
  const count = listed(trips, kind, f, mine, live).length;
  const set = (next: Partial<ListFilter>) => store.set((now) => ({ ...now, ...next }));
  return (
    <View style={styles.body}>
      {kind === "all" ? <Pills label="Kind of trip" options={STYLES} value={f.style} onChange={(style) => set({ style })} /> : null}
      <Pills label="Leaving from" options={[{ value: "", label: "Any city" }, ...(data?.origins ?? []).map((o) => ({ value: o.slug, label: o.name }))]} value={f.city ?? ""} onChange={(v) => set({ city: data?.origins.find((o) => o.slug === v)?.slug ?? null })} />
      <Pills label="Month" options={[{ value: "", label: "Any month" }, ...months.map((m) => ({ value: m, label: monthName(m) }))]} value={f.month ?? ""} onChange={(v) => set({ month: v || null })} />
      <Pills
        label="Length"
        options={[
          { value: "all", label: "Any length" },
          { value: "short", label: "Up to 4 days" },
          { value: "long", label: "5 days or more" },
        ]}
        value={f.length}
        onChange={(length) => set({ length })}
      />
      <Pills
        label="Pace"
        options={[
          { value: "all", label: "Any pace" },
          { value: "Easy", label: "Easy" },
          { value: "Moderate", label: "Moderate" },
          { value: "Active", label: "Active" },
        ]}
        value={f.pace}
        onChange={(pace) => set({ pace })}
      />
      <View style={styles.people}>
        <View style={styles.show}>
          <Txt as="label">People</Txt>
          <Txt as="small" tone="muted">
            Dates with enough seats together
          </Txt>
        </View>
        <Stepper value={f.people} max={20} onChange={(people) => set({ people })} label="People" />
      </View>
      <View style={styles.foot}>
        <Button
          label="Clear all"
          kind="quiet"
          onPress={() => {
            haptic.tick();
            store.set((now) => ({ ...PLAIN, q: now.q, sort: now.sort }));
          }}
        />
        <Button label={count === 0 ? "Nothing fits" : `Show ${count} ${count === 1 ? "trip" : "trips"}`} onPress={() => close()} style={styles.show} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.xl },
  people: { flexDirection: "row", alignItems: "center", gap: space.m },
  foot: { flexDirection: "row", gap: space.m },
  show: { flex: 1 },
});
