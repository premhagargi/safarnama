import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color } from "~/theme/tokens";

const STAR = "M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.11 6.47L12 17.45 6.19 20.5l1.11-6.47L2.6 9.45l6.5-.95Z";

export function Star({ size = 15 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={STAR} fill={color.action} />
    </Svg>
  );
}

/** Five stars filled to the nearest tenth over pale outlines, as on the site. */
export function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  const five = (on: boolean) =>
    [0, 1, 2, 3, 4].map((n) => (
      <Svg key={n} width={size} height={size} viewBox="0 0 24 24">
        <Path d={STAR} fill={on ? color.action : "none"} stroke={color.action} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    ));
  const filled = Math.min(5, Math.max(0, rating)) / 5;
  return (
    <View style={{ width: size * 5, height: size }} accessible accessibilityRole="image" accessibilityLabel={`${rating} out of 5 stars`}>
      <View style={styles.pale}>{five(false)}</View>
      <View style={[styles.filled, { width: size * 5 * filled }]}>
        <View style={[styles.five, { width: size * 5 }]}>{five(true)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pale: { flexDirection: "row", opacity: 0.4 },
  filled: { position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden" },
  /** Kept at full width, so a part star is cut and not squeezed. */
  five: { flexDirection: "row" },
});
