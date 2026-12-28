import { StyleSheet, View } from "react-native";
import type { CatalogueTrip } from "~/lib/trips";
import { color, space } from "~/theme/tokens";
import { Icon, type IconName } from "~/ui/Icon";
import { Txt } from "~/ui/Txt";

/** What people check before anything else, in two columns they can take in at a glance. */
export function TripFacts({ trip }: { trip: CatalogueTrip }) {
  const host = trip.included.some((line) => /\bhost\b/i.test(line));
  const facts: [IconName, string, string][] = [
    ["calendar", `${trip.days} days, ${trip.nights} nights`, trip.stay.type],
    ["customers", trip.groupSize, trip.transit === null ? "You make your own way there" : host ? "With a host throughout" : "Travelling together"],
    ["route", `${trip.pace} pace`, `Best for ${trip.bestFor.charAt(0).toLowerCase()}${trip.bestFor.slice(1)}`],
  ];
  return (
    <View style={styles.wrap}>
      <Txt tone="soft">{trip.subline}</Txt>
      {facts.map(([icon, title, line]) => (
        <View key={title} style={styles.fact} accessible accessibilityLabel={`${title}. ${line}`}>
          <Icon name={icon} size={20} color={color.inkSoft} />
          <View style={styles.words}>
            <Txt as="strong">{title}</Txt>
            <Txt as="small" tone="muted">
              {line}
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, paddingTop: space.s, gap: space.m },
  fact: { flexDirection: "row", gap: space.m, alignItems: "center" },
  words: { flex: 1 },
});
