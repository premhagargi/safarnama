import MaskedViewBase from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";

// Its own types predate React Native's strict ones.
const MaskedView = MaskedViewBase as unknown as ComponentType<ViewProps & { maskElement: ReactElement }>;

// Nothing above the words; then a long, eased ramp, so the blur has no line where it starts.
const STOPS = [0, 0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
const FADE = ["rgba(0,0,0,0)", "rgba(0,0,0,0)", "rgba(0,0,0,0.12)", "rgba(0,0,0,0.38)", "rgba(0,0,0,0.7)", "rgba(0,0,0,0.92)", "rgba(0,0,0,1)"] as const;

/**
 * The mask is drawn on a picture six times smaller, then enlarged. It only ever holds something out of
 * focus, so nothing is lost, and an Android phone, which draws a mask by hand each time a card comes on
 * the screen, has a thirty-sixth of the work.
 */
const SMALL = 6;

/** Shows its children fading in from the top down, with no edge anywhere. For what is out of focus. */
export function SoftFromTop({ children }: { children: ReactNode }) {
  return (
    <View style={styles.small} pointerEvents="none">
      <MaskedView style={StyleSheet.absoluteFill} maskElement={<LinearGradient colors={FADE} locations={STOPS} style={StyleSheet.absoluteFill} />}>
        {children}
      </MaskedView>
    </View>
  );
}

/** How far to blur what goes in it, at that size. */
export const SOFT_BLUR = 8;

const styles = StyleSheet.create({
  small: { position: "absolute", top: 0, left: 0, width: `${100 / SMALL}%`, height: `${100 / SMALL}%`, transformOrigin: "top left", transform: [{ scale: SMALL }] },
});
