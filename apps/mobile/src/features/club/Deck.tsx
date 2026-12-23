import { ScrollView, StyleSheet, View } from "react-native";
import type { CatalogueTrip } from "~/lib/trips";
import { splitName } from "~/lib/trips";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Txt } from "~/ui/Txt";
import { TripPhoto } from "../TripPhoto";

const WIDE = 132;

/** One card a place. The ones a guest has finished are in colour, first; the rest wait their turn. */
export function Deck({ trips, been }: { trips: CatalogueTrip[]; /** Place → "Jan 2027", for the places finished. */ been: Map<string, string> }) {
  const { ratio } = useFrame();
  const places = [...new Map(trips.map((t) => [splitName(t.name).place, t])).entries()].sort(([a], [b]) => Number(been.has(b)) - Number(been.has(a)));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.deck}>
      {places.map(([place, trip]) => {
        const when = been.get(place);
        const photo = trip.photos[0];
        return (
          <View key={place} accessible accessibilityLabel={when ? `${place}, ${when}` : `${place}, not yet`} style={[styles.card, { height: WIDE / ratio + 58 }, when ? styles.mine : styles.waiting]}>
            {when && photo ? (
              <View style={{ height: WIDE / ratio - 12, borderRadius: 12, overflow: "hidden" }}>
                <TripPhoto photo={photo} tone={trip.tone} />
              </View>
            ) : (
              <View style={{ height: WIDE / ratio - 12 }} />
            )}
            <View style={styles.words}>
              <Txt as="label" numberOfLines={1} tone={when ? "ink" : "muted"}>
                {place}
              </Txt>
              <Txt as="small" tone="muted" numberOfLines={1}>
                {when ?? "Not yet"}
              </Txt>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  deck: { paddingHorizontal: space.gutter, gap: space.m },
  card: { width: WIDE, borderRadius: radius.photo + 2, padding: 6 },
  mine: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  waiting: { borderWidth: 1.5, borderStyle: "dashed", borderColor: color.line },
  words: { paddingHorizontal: 6, paddingTop: 7 },
});
