import { StyleSheet, View } from "react-native";
import { clock } from "~/lib/plan";
import type { CatalogueTrip } from "~/lib/trips";
import { space } from "~/theme/tokens";
import { Fold } from "~/ui/Fold";
import { Txt } from "~/ui/Txt";

/** Every day as a line that opens. On the trip itself, today is open and what's on now stands out. */
export function DayByDay({ trip, open, now }: { trip: CatalogueTrip; open?: number | null; now?: number | null }) {
  return (
    <View>
      {trip.itinerary.map((day) => (
        <Fold key={day.day} note={`Day ${day.day}`} title={day.title} startOpen={day.day === open}>
          <View style={styles.rows}>
            {day.rows.map((row, i) => {
              const on = day.day === open && i === now;
              return (
                <View key={`${row.time}${row.title}`} style={styles.row} accessible accessibilityLabel={`${on ? "Now. " : ""}${clock(row.time)}. ${row.title}. ${row.line ?? ""}`}>
                  <Txt as={on ? "smallStrong" : "small"} tone={on ? "action" : "muted"} style={styles.time}>
                    {on ? "Now" : clock(row.time)}
                  </Txt>
                  <View style={styles.fill}>
                    <Txt as="label">{row.title}</Txt>
                    {row.line ? (
                      <Txt as="small" tone="muted">
                        {row.line}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </Fold>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: space.m },
  row: { flexDirection: "row", gap: space.m },
  time: { width: 68 },
  fill: { flex: 1 },
});
