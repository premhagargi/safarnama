import MaskedViewBase from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { StyleSheet, type ViewProps } from "react-native";

// Its own types predate React Native's strict ones.
const MaskedView = MaskedViewBase as unknown as ComponentType<ViewProps & { maskElement: ReactElement }>;

const STOPS = [0, 0.44, 0.66, 1] as const;
const FADE = ["rgba(0,0,0,0)", "rgba(0,0,0,0)", "rgba(0,0,0,0.94)", "rgba(0,0,0,1)"] as const;

/** Shows its children fading in from the top down, with no edge anywhere. */
export function SoftFromTop({ children }: { children: ReactNode }) {
  return (
    <MaskedView style={StyleSheet.absoluteFill} pointerEvents="none" maskElement={<LinearGradient colors={FADE} locations={STOPS} style={StyleSheet.absoluteFill} />}>
      {children}
    </MaskedView>
  );
}
