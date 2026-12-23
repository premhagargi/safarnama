import { StyleSheet, View } from "react-native";
import type { Step } from "@/lib/trip-stage";
import { color, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Txt } from "~/ui/Txt";

const WHO = { you: "With you", us: "With us" } as const;
const SAID = { done: "done", now: "in progress", next: "later" } as const;

/** Where things stand, top to bottom, and whose move each one is. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <View accessibilityRole="list">
      {steps.map((s, i) => (
        <View key={`${i}${s.title}`} style={styles.step} accessible accessibilityLabel={`${s.title}, ${SAID[s.state]}. ${s.detail ?? ""}`}>
          <View style={styles.rail}>
            <View style={[styles.dot, s.state === "done" && styles.done, s.state === "now" && (s.who === "you" ? styles.mine : styles.ours)]}>{s.state === "done" ? <Icon name="check" size={14} color={color.cream} stroke={2.8} /> : null}</View>
            {i < steps.length - 1 ? <View style={styles.line} /> : null}
          </View>
          <View style={styles.words}>
            <View style={styles.top}>
              <Txt as="strong" style={styles.fill}>
                {s.title}
              </Txt>
              {s.who && s.state !== "done" ? (
                <Txt as="smallStrong" tone={s.who === "you" && s.state === "now" ? "action" : "muted"}>
                  {WHO[s.who]}
                </Txt>
              ) : null}
            </View>
            {s.detail ? <Txt tone="muted">{s.detail}</Txt> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: space.m },
  rail: { width: 24, alignItems: "center" },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: color.line, backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  done: { backgroundColor: color.ok, borderColor: color.ok },
  mine: { borderWidth: 7, borderColor: color.action },
  ours: { borderWidth: 7, borderColor: color.inkSoft },
  line: { flex: 1, width: 2, borderRadius: 1, backgroundColor: color.line, marginVertical: 4, minHeight: 14 },
  words: { flex: 1, paddingBottom: space.l },
  top: { flexDirection: "row", gap: space.m, alignItems: "baseline" },
  fill: { flex: 1 },
});
