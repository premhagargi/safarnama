import { ScrollView, StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, radius, space } from "~/theme/tokens";
import { Field } from "~/ui/Field";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import type { Person } from "./draft";

const GENDERS = [
  ["female", "Female"],
  ["male", "Male"],
  ["other", "Other"],
] as const;

/** Nothing is picked for anyone. Tapping the picked one again clears it. */
export function Gender({ value, onChange, who }: { value: string; onChange: (v: string) => void; who: string }) {
  return (
    <View style={styles.gender}>
      <Txt as="label" style={styles.label}>
        Gender
      </Txt>
      <View style={styles.track}>
        {GENDERS.map(([v, label]) => {
          const on = value === v;
          return (
            <Press
              key={v}
              onPress={() => {
                haptic.tick();
                onChange(on ? "" : v);
              }}
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${label}, ${who}`}
              style={[styles.option, on && styles.on]}
            >
              <Txt as="smallStrong" tone={on ? "cream" : "soft"} numberOfLines={1}>
                {label}
              </Txt>
            </Press>
          );
        })}
      </View>
      <Txt as="small" tone="muted" style={styles.hint}>
        Optional
      </Txt>
    </View>
  );
}

export interface SavedPerson {
  id: string;
  fullName: string;
  gender: string | null;
  dateOfBirth: string | null;
}

/** Saved people keep an age or a date of birth; the form asks for an age. */
export function ageOf(saved: string | null, now = Date.now()): string {
  const v = saved?.trim() ?? "";
  if (/^\d{1,3}$/.test(v)) return v;
  const born = /^\d{4}-\d{2}-\d{2}/.test(v) ? Date.parse(v.slice(0, 10)) : NaN;
  return Number.isFinite(born) ? String(Math.floor((now - born) / 31_557_600_000)) : "";
}

/** People already on the account, one tap to fill a form. */
export function FillIn({ people, onPick }: { people: SavedPerson[]; onPick: (p: Person) => void }) {
  if (people.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.people}>
      {people.map((p) => (
        <Press
          key={p.id}
          onPress={() => {
            haptic.tick();
            onPick({ name: p.fullName, age: ageOf(p.dateOfBirth), gender: p.gender?.toLowerCase() ?? "" });
          }}
          accessibilityLabel={`Fill in ${p.fullName}`}
          style={styles.chip}
        >
          <Txt as="smallStrong">{p.fullName.split(" ")[0]}</Txt>
        </Press>
      ))}
    </ScrollView>
  );
}

export function AgeAndGender({ person, onChange, who, error }: { person: Person; onChange: (p: Person) => void; who: string; error?: string | null }) {
  return (
    <View style={styles.two}>
      <View style={styles.age}>
        <Field label="Age" hint="Optional" value={person.age} onChangeText={(v) => onChange({ ...person, age: v.replace(/\D/g, "").slice(0, 3) })} error={error} keyboardType="number-pad" inputMode="numeric" accessibilityLabel={`Age, ${who}, optional`} maxLength={3} />
      </View>
      <Gender value={person.gender} onChange={(gender) => onChange({ ...person, gender })} who={who} />
    </View>
  );
}

const styles = StyleSheet.create({
  two: { flexDirection: "row", gap: space.m },
  age: { width: 92 },
  gender: { flex: 1 },
  label: { marginBottom: space.s },
  track: { flexDirection: "row", height: 56, padding: 4, borderRadius: radius.field, backgroundColor: color.sunk },
  option: { flex: 1, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: color.ink },
  hint: { marginTop: 6 },
  people: { gap: space.s, paddingBottom: space.m },
  chip: { height: 44, paddingHorizontal: space.l, borderRadius: radius.pill, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
});
