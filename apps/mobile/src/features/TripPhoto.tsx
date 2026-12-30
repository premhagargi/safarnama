import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { memo } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import type { CataloguePhoto } from "@/data/catalogue-types";
import { photoUrl } from "~/lib/photos";
import { between } from "~/morph/math";
import { color, radius } from "~/theme/tokens";
import { SOFT_BLUR, SoftFromTop } from "~/ui/Soft";

/** Cards and the page they open start from this one file, so the photo never reloads on the way. */
const SHARED_WIDTH = 640;
const SCALE = Math.min(PixelRatio.get(), 3);

export const sharedPhoto = (photo: CataloguePhoto) => photoUrl(photo, SHARED_WIDTH);

/** Holds the photo where the site holds it: some sit lower in a taller cut, so the landmark clears the words. */
function framed({ frame }: CataloguePhoto) {
  return {
    style: { position: "absolute", left: 0, right: 0, bottom: 0, height: `${100 + frame.rise}%` } as const,
    contentPosition: { left: `${frame.x}%`, top: `${frame.y}%` } as const,
    contentFit: "cover" as const,
    cachePolicy: "memory-disk" as const,
  };
}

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
  /** No words on it, so it is held in the middle, as the site does. */
  centred?: boolean;
}

/** A trip photo. Fills whatever holds it. */
export const TripPhoto = memo(function TripPhoto({ photo, tone, width = 0, soft = false, arriving, onReady, describe = false, centred = false }: Props) {
  const base = sharedPhoto(photo);
  const frame = framed(centred ? { ...photo, frame: { x: 50, y: 50, rise: 0 } } : photo);
  const sharp = width * SCALE > SHARED_WIDTH ? photoUrl(photo, width, SCALE) : null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone }]} accessible={describe} accessibilityRole={describe ? "image" : undefined} accessibilityLabel={describe ? photo.alt : undefined}>
      <Image source={base} {...frame} transition={onReady ? 0 : 220} recyclingKey={base} onDisplay={onReady} onError={onReady} />
      {sharp ? <Image source={sharp} {...frame} transition={260} recyclingKey={sharp} /> : null}
      {soft ? <SoftEdge photo={photo} arriving={arriving} /> : null}
    </View>
  );
});

/**
 * Only the part behind the words, out of focus: the photo's own colours, no tint laid on it,
 * fading in with no edge. The words carry a soft shadow of their own for bright photos.
 */
function SoftEdge({ photo, arriving }: { photo: CataloguePhoto; arriving?: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: arriving ? between(arriving.get(), 0.15, 0.85) : 1 }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <SoftFromTop>
        <Image source={photoUrl(photo, 320)} {...framed(photo)} blurRadius={SOFT_BLUR} />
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

/** The page rises over the photo's lower edge on a soft curve, as it does on the site. */
export const LIP = radius.sheet;

export function PageLip({ arriving, ground = color.surface }: { arriving?: SharedValue<number>; /** The page it belongs to. */ ground?: string }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: arriving ? (1 - between(arriving.get(), 0.55, 1)) * (LIP + 2) : 0 }] }));
  return <Animated.View pointerEvents="none" style={[styles.lip, { backgroundColor: ground }, style]} />;
}

const styles = StyleSheet.create({
  shade: { position: "absolute", top: 0, left: 0, right: 0 },
  lip: { position: "absolute", left: 0, right: 0, bottom: -1, height: LIP + 1, borderTopLeftRadius: LIP, borderTopRightRadius: LIP },
});
