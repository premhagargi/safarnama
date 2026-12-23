import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

const mask = { maskImage: "linear-gradient(to bottom, transparent 44%, rgba(0,0,0,0.94) 66%, #000 100%)" } as unknown as ViewStyle;

export function SoftFromTop({ children }: { children: ReactNode }) {
  return (
    <View style={[StyleSheet.absoluteFill, mask]} pointerEvents="none">
      {children}
    </View>
  );
}
