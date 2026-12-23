import { Image } from "expo-image";
import { useState } from "react";
import { PixelRatio, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, useExclusiveGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import type { CataloguePhoto } from "@/data/catalogue-types";
import { photoUrl } from "~/lib/photos";
import { shouldClose } from "~/morph/math";
import { SHEET } from "~/theme/motion";
import { sharedPhoto } from "../TripPhoto";
import { hold, keepUnder, reach, restingPlace } from "./zoom";

const MAX = 4;
const CLOSER = 2.4;

interface Props {
  photo: CataloguePhoto;
  current: boolean;
  /** Zoomed in: a drag moves the photo, any way it goes. */
  zoomed: boolean;
  /** 0 = in its place on the trip page, 1 = full screen. */
  t: SharedValue<number>;
  /** How far it has been pulled down to put it away. */
  pull: SharedValue<number>;
  /** Height of the trip page's photo to travel from and to; null to only fade. */
  hero: number | null;
  onZoom: (on: boolean) => void;
  onTap: () => void;
  onClose: () => void;
}

export function ZoomPhoto({ photo, current, zoomed, t, pull, hero, onZoom, onTap, onClose }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  // Until the file says otherwise, a photo is taken to be three wide by two high.
  const [shape, setShape] = useState(1.5);
  const w = Math.min(W, H * shape);
  const h = w / shape;

  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const from = useSharedValue({ scale: 1, x: 0, y: 0 });

  const keep = () => {
    "worklet";
    from.set({ scale: scale.get(), x: x.get(), y: y.get() });
  };
  const rest = () => {
    "worklet";
    const s = Math.min(MAX, Math.max(1, scale.get()));
    scale.set(withSpring(s, SHEET));
    x.set(withSpring(hold(x.get(), reach(w, W, s)), SHEET));
    y.set(withSpring(hold(y.get(), reach(h, H, s)), SHEET));
    scheduleOnRN(onZoom, s > 1.01);
  };

  const pinch = usePinchGesture({
    onActivate: () => {
      "worklet";
      keep();
      scheduleOnRN(onZoom, true);
    },
    onUpdate: (e) => {
      "worklet";
      const f = from.get();
      const s = Math.min(MAX * 1.2, Math.max(0.8, f.scale * e.scale));
      scale.set(s);
      x.set(keepUnder(f.x, e.focalX - W / 2, f.scale, s));
      y.set(keepUnder(f.y, e.focalY - H / 2, f.scale, s));
    },
    onDeactivate: () => {
      "worklet";
      rest();
    },
  });

  const move = usePanGesture({
    // Sideways belongs to the pager until the photo is zoomed in.
    activeOffsetX: zoomed ? [-4, 4] : undefined,
    activeOffsetY: zoomed ? [-4, 4] : [-12, 12],
    maxPointers: 1,
    onActivate: () => {
      "worklet";
      keep();
    },
    onUpdate: (e) => {
      "worklet";
      const f = from.get();
      if (f.scale > 1.01) {
        x.set(hold(f.x + e.translationX, reach(w, W, f.scale)));
        y.set(hold(f.y + e.translationY, reach(h, H, f.scale)));
      } else pull.set(e.translationY);
    },
    onDeactivate: (e) => {
      "worklet";
      if (from.get().scale > 1.01) return rest();
      if (shouldClose(Math.abs(e.translationY), Math.abs(e.velocityY), H * 0.5)) scheduleOnRN(onClose);
      else pull.set(withSpring(0, SHEET));
    },
  });

  const twice = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      "worklet";
      const near = scale.get() > 1.01;
      const s = near ? 1 : CLOSER;
      scale.set(withSpring(s, SHEET));
      x.set(withSpring(near ? 0 : hold(keepUnder(0, e.x - W / 2, 1, s), reach(w, W, s)), SHEET));
      y.set(withSpring(near ? 0 : hold(keepUnder(0, e.y - H / 2, 1, s), reach(h, H, s)), SHEET));
      scheduleOnRN(onZoom, !near);
    },
  });
  const once = useTapGesture({
    maxDistance: 10,
    onActivate: () => {
      "worklet";
      scheduleOnRN(onTap);
    },
  });

  const gesture = useSimultaneousGestures(pinch, move, useExclusiveGestures(twice, once));

  const home = hero === null ? { scale: 1, x: 0, y: 0 } : restingPlace(w, h, W, H, hero, photo.frame);
  const travel = useAnimatedStyle(() => {
    const k = t.get();
    const s = home.scale + (1 - home.scale) * k;
    const away = 1 - k;
    const shrink = 1 - Math.min(0.12, Math.abs(pull.get()) / H / 2);
    return { opacity: hero === null ? k : 1, transform: [{ translateX: home.x * away + x.get() }, { translateY: home.y * away + y.get() + (current ? pull.get() : 0) }, { scale: s * scale.get() * shrink }] };
  });
  // Cut to that same box on the way, so a tall photo doesn't spill over the page.
  const cutBelow = useAnimatedStyle(() => ({ transform: [{ translateY: hero === null ? 0 : (hero - H) * (1 - t.get()) }] }));
  const undoCut = useAnimatedStyle(() => ({ transform: [{ translateY: hero === null ? 0 : -(hero - H) * (1 - t.get()) }] }));

  const base = sharedPhoto(photo);
  return (
    <GestureDetector gesture={gesture} touchAction={zoomed ? "none" : "pan-x"}>
      <View style={{ width: W, height: H }} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={photo.alt} accessibilityActions={[{ name: "activate", label: "Show or hide the buttons" }]} onAccessibilityAction={onTap}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.clip, cutBelow]}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.centre, undoCut]}>
            <Animated.View style={[{ width: w, height: h }, travel]}>
              <Image source={base} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" onLoad={(e) => setShape(e.source.width / e.source.height)} />
              <Image source={photoUrl(photo, W * 1.6, Math.min(PixelRatio.get(), 3))} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={240} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ clip: { overflow: "hidden" }, centre: { alignItems: "center", justifyContent: "center" } });
