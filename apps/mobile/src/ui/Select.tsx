import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { createStore } from "~/lib/store";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { Txt } from "./Txt";

export interface Option {
  value: string;
  label: string;
  detail?: string;
}

/** What the chooser sheet is showing right now. In memory only. */
export const askStore = createStore<{ title: string; options: readonly Option[]; value: string; pick: (v: string) => void } | null>(null);

/** Looks like a field, opens a sheet with every choice. For lists too long to lay out as pills. */
export function Select({ label, value, options, onChange, placeholder = "Choose", error, disabled = false }: { label: string; value: string; options: readonly Option[]; onChange: (v: string) => void; placeholder?: string; error?: string | null; disabled?: boolean }) {
  const picked = options.find((o) => o.value === value);
  return (
    <View>
      <Txt as="label" style={styles.label} accessibilityElementsHidden importantForAccessibility="no">
        {label}
      </Txt>
      <Press
        give={0.99}
        disabled={disabled}
        accessibilityLabel={`${label}. ${picked?.label ?? placeholder}${error ? `. ${error}` : ""}`}
        accessibilityHint="Opens the choices"
        onPress={() => {
          askStore.set({ title: label, options, value, pick: onChange });
          router.push("/choose");
        }}
        style={[styles.field, error ? styles.wrong : null]}
      >
        <Txt numberOfLines={1} tone={picked ? "ink" : "muted"} style={styles.value}>
          {picked?.label ?? placeholder}
        </Txt>
        <Icon name="chevronDown" size={20} color={color.inkMuted} />
      </Press>
      <Txt as="small" style={styles.line} accessibilityLiveRegion="polite">
        {error ?? " "}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: space.s },
  field: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.m, paddingHorizontal: space.l, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: "#ffffff" },
  wrong: { borderColor: color.action },
  value: { flex: 1, fontSize: 17 },
  line: { minHeight: 20, marginTop: 6, color: color.actionPressed },
});
