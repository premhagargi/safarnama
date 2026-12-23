import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { memo } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import type { CataloguePhoto } from "@/data/catalogue";
import { photoUrl } from "~/lib/photos";
import { between } from "~/morph/math";
import { SoftFromTop } from "~/ui/Soft";

/** Cards and the page they open start from this one file, so the photo never reloads on the way. */
const SHARED_WIDTH = 640;
const SCALE = Math.min(PixelRatio.get(), 3);

export const sharedPhoto = (photo: CataloguePhoto) => photoUrl(photo, SHARED_WIDTH);

interface Props {
  photo: CataloguePhoto;
  /** Shown while the photo loads. */
  tone: string;
  /** Width it is drawn at. Wider than a card asks for the sharper file on top. */
  width?: number;
  /** Words sit on the lower part, so blur and darken it, in the photo's own colours. */
  soft?: boolean;
  /** Brings the soft part in with a transition; leave out to have it always there. */
  arriving?: SharedValue<number>;
  onReady?: () => void;
  describe?: boolean;
}

/** A trip photo. Fills whatever holds it. */
export const TripPhoto = memo(function TripPhoto({ photo, tone, width = 0, soft = false, arriving, onReady, describe = false }: Props) {
  const base = sharedPhoto(photo);
  const sharp = width * SCALE > SHARED_WIDTH ? photoUrl(photo, width, SCALE) : null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone }]} accessible={describe} accessibilityRole={describe ? "image" : undefined} accessibilityLabel={describe ? photo.alt : undefined}>
      <Image source={base} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={onReady ? 0 : 220} recyclingKey={base} onDisplay={onReady} onError={onReady} />
      {sharp ? <Image source={sharp} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={260} recyclingKey={sharp} /> : null}
      {soft ? <SoftEdge photo={photo} arriving={arriving} /> : null}
    </View>
  );
});

/**
 * The lower part of the photo, out of focus and darkened, never a flat colour.
 * The darkening alone keeps cream words above 4.5:1 even on white salt flats.
 */
function SoftEdge({ photo, arriving }: { photo: CataloguePhoto; arriving?: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: arriving ? between(arriving.get(), 0.15, 0.85) : 1 }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <SoftFromTop>
        <Image source={photoUrl(photo, 320)} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={22} cachePolicy="memory-disk" />
        <LinearGradient colors={["rgba(20,18,24,0.3)", "rgba(20,18,24,0.6)", "rgba(20,18,24,0.72)"]} locations={[0.44, 0.66, 1]} style={StyleSheet.absoluteFill} />
      </SoftFromTop>
    </Animated.View>
  );
}

/** Keeps the status bar and the round buttons readable on a bright sky. */
export function TopShade({ height, arriving }: { height: number; arriving?: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: arriving ? between(arriving.get(), 0.5, 1) : 1 }));
  return (
    <Animated.View pointerEvents="none" style={[styles.shade, { height }, style]}>
      <LinearGradient colors={["rgba(20,18,24,0.5)", "rgba(20,18,24,0)"]} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ shade: { position: "absolute", top: 0, left: 0, right: 0 } });
