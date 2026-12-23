import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Ghost } from "~/ui/States";
import { PageLip } from "../TripPhoto";
import { THUMB } from "../TripRow";

/** Explore before its first trips arrive, in the shape they will take. */
export function ExploreGhost() {
  const { hero, ratio } = useFrame();
  return (
    <View style={styles.page} accessible accessibilityLabel="Loading trips" accessibilityRole="progressbar">
      <StatusBar style="dark" />
      <View>
        <Ghost style={{ height: hero, borderRadius: 0 }} />
        <PageLip />
      </View>
      <View style={styles.chips}>
        {[88, 82, 96, 104].map((w) => (
          <Ghost key={w} style={{ width: w, height: 44, borderRadius: radius.pill }} />
        ))}
      </View>
      <Ghost style={styles.heading} />
      {[0, 1, 2].map((n) => (
        <View key={n} style={styles.row}>
          <Ghost style={{ width: THUMB, height: THUMB / ratio, borderRadius: radius.photo }} />
          <View style={styles.words}>
            <Ghost style={{ width: "52%", height: 18 }} />
            <Ghost style={{ width: "72%", height: 14 }} />
            <Ghost style={{ width: "40%", height: 14 }} />
            <Ghost style={{ width: "32%", height: 16 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface, overflow: "hidden" },
  chips: { flexDirection: "row", gap: space.s, paddingHorizontal: space.gutter, marginTop: space.xs },
  heading: { width: 210, height: 20, marginHorizontal: space.gutter, marginTop: space.gutter, marginBottom: space.m },
  row: { flexDirection: "row", alignItems: "center", gap: space.l, paddingHorizontal: space.gutter, paddingVertical: 10 },
  words: { flex: 1, gap: space.s },
});
