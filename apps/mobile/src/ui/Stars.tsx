import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color } from "~/theme/tokens";

const STAR = "M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.45 6.19 20.5l1.11-6.47L2.6 9.45l6.5-.95Z";

export function Star({ size = 15, on = true }: { size?: number; on?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={STAR} fill={on ? color.action : color.paperLine} />
    </Svg>
  );
}

/** Whole stars, to the nearest one. The number beside them is exact. */
export function Stars({ rating, size }: { rating: number; size?: number }) {
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} on={n <= Math.round(rating)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", gap: 2 } });
