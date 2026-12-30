import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

const SMALL = 6;
const mask = { maskImage: "linear-gradient(to bottom, transparent 44%, rgba(0,0,0,0.94) 66%, #000 100%)" } as unknown as ViewStyle;

export function SoftFromTop({ children }: { children: ReactNode }) {
  return (
    <View style={[styles.small, mask]} pointerEvents="none">
      {children}
    </View>
  );
}

export const SOFT_BLUR = 24 / SMALL;

const styles = StyleSheet.create({
  small: { position: "absolute", top: 0, left: 0, width: `${100 / SMALL}%`, height: `${100 / SMALL}%`, transformOrigin: "top left", transform: [{ scale: SMALL }] },
});
