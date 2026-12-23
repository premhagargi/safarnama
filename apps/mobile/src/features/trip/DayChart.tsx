import { StyleSheet, View } from "react-native";
import type { ItineraryDay } from "@/data/types";
import { blocksOf, type BlockKind } from "~/lib/plan";
import { color, space } from "~/theme/tokens";
import { Txt } from "~/ui/Txt";

const START = 5;
const END = 23;
const HEIGHT = 168;
const FILL: Record<BlockKind, string> = { group: color.action, yours: color.sage, meal: "#f0b849", travel: "#aaa4ac" };
const KEY: [BlockKind, string][] = [
  ["group", "With the group"],
  ["yours", "Yours"],
  ["meal", "Meals"],
  ["travel", "Travel"],
];

const at = (h: number) => ((Math.min(END, Math.max(START, h)) - START) / (END - START)) * HEIGHT;

/** "Easy pace" as something you can see: every day from 5 am to 11 pm, and what fills it. */
export function DayChart({ days, pace }: { days: ItineraryDay[]; pace: string }) {
  const free = days.filter((d) => d.rows.some((r) => r.kind === "free")).length;
  return (
    <View accessible accessibilityLabel={`${pace} pace. ${free} of ${days.length} days have time of your own.`}>
      <View style={styles.chart}>
        <View style={styles.hours}>
          {[
            [6, "6 am"],
            [12, "Noon"],
            [18, "6 pm"],
          ].map(([h, label]) => (
            <Txt key={label} as="tab" tone="muted" style={[styles.hour, { top: at(h as number) - 8 }]}>
              {label}
            </Txt>
          ))}
        </View>
        {days.map((day) => (
          <View key={day.day} style={styles.day}>
            <View style={styles.column}>
              {blocksOf(day).map((b, i) => (
                <View key={i} style={[styles.block, { top: at(b.from) + 1, height: Math.max(5, at(b.to) - at(b.from) - 2), backgroundColor: FILL[b.kind] }]} />
              ))}
            </View>
            <Txt as="tab" tone="muted" style={styles.centre}>
              {day.day}
            </Txt>
          </View>
        ))}
      </View>
      <View style={styles.key}>
        {KEY.map(([kind, label]) => (
          <View key={kind} style={styles.item}>
            <View style={[styles.dot, { backgroundColor: FILL[kind] }]} />
            <Txt as="small" tone="soft">
              {label}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: "row", gap: 6 },
  hours: { width: 40, height: HEIGHT },
  hour: { position: "absolute", left: 0 },
  day: { flex: 1, gap: 6 },
  column: { height: HEIGHT, borderRadius: 8, backgroundColor: color.sunk, overflow: "hidden" },
  block: { position: "absolute", left: 0, right: 0, borderRadius: 3 },
  centre: { textAlign: "center" },
  key: { flexDirection: "row", flexWrap: "wrap", columnGap: space.l, rowGap: space.xs, marginTop: space.m },
  item: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
});
