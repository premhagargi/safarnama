/** The guest's own photo, zoomed in on the detail in question. It glides from one to the next. */
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, View } from "react-native";
import { CODE_SPOT, type Spot } from "../core";
import type { Photo } from "../native";
import type { ScannerTheme } from "./theme";

/** The cut photo keeps a little of the table round the page: see PhotoStore on each platform. */
const onPhoto = ([x, y, w, h]: Spot): Spot => {
  const f = (v: number) => (v - 0.5) / 1.03 + 0.5;
  return [f(x), f(y), w / 1.03, h / 1.03];
};

export function PhotoCrop({ t, photo, spot, whole, height, still, onPress }: { t: ScannerTheme; photo: Photo; spot?: Spot; whole: boolean; height: number; still: boolean; onPress(): void }) {
  const [width, setWidth] = useState(0);
  const move = useRef({ x: new Animated.Value(0), y: new Animated.Value(0), z: new Animated.Value(1), ring: new Animated.Value(0) }).current;
  const ratio = photo.height / photo.width;
  const fullHeight = width * ratio;
  const [x, y, w, h] = onPhoto(spot ?? CODE_SPOT);
  // Close enough to read with ease, but always with some of the page round it to show where it is.
  const zoom = whole || !width ? 1 : Math.max(1, Math.min(3.2, 0.72 / Math.max(w, 0.2), (height * 0.42) / Math.max(1, h * fullHeight)));
  const clamp = (v: number, room: number, size: number) => Math.min(0, Math.max(room - size, v));
  const left = clamp(width / 2 - (x + w / 2) * width * zoom, width, width * zoom);
  const top = whole ? 0 : clamp(height / 2 - (y + h / 2) * fullHeight * zoom, height, fullHeight * zoom);
  const placed = useRef(false);

  useEffect(() => {
    if (!width) return;
    const ms = still || !placed.current ? 0 : 420;
    placed.current = true;
    const to = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    // Scaling happens round the middle, so the shift makes up for it.
    Animated.parallel([to(move.x, left + (width * (zoom - 1)) / 2), to(move.y, top + (fullHeight * (zoom - 1)) / 2), to(move.z, zoom), to(move.ring, spot && !whole ? 1 : 0)]).start();
  }, [fullHeight, left, move, spot, still, top, whole, width, zoom]);

  const pad = 6 / zoom;
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={whole ? "Photo of the passport page. Zoom back in" : "Photo of the passport page. See all of it"} onPress={onPress} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[s.box, { height: whole ? fullHeight : height, backgroundColor: t.calmButton, borderColor: t.line }]}>
      {width > 0 && (
        <Animated.View style={{ width, height: fullHeight, transform: [{ translateX: move.x }, { translateY: move.y }, { scale: move.z }] }}>
          <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="stretch" accessible={false} />
          <Animated.View style={{ position: "absolute", left: x * width - pad, top: y * fullHeight - pad, width: w * width + pad * 2, height: h * fullHeight + pad * 2, borderRadius: 8 / zoom + 1, borderWidth: 2.5 / zoom, borderColor: t.action, opacity: move.ring }} />
        </Animated.View>
      )}
      <View style={StyleSheet.absoluteFill} />
    </Pressable>
  );
}

const s = StyleSheet.create({ box: { borderRadius: 18, borderWidth: 1, overflow: "hidden" } });
