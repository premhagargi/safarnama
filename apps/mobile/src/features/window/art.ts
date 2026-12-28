import { Image, type ImageRef } from "expo-image";
import type { ImageSourcePropType } from "react-native";

/** Rendered once in 3D with real light, so the phone only has to move flat pictures. Sources and sizes are in assets/window/README.md. */
const FILES = {
  sky: require("~assets/window/sky.webp"),
  wing: require("~assets/window/wing.webp"),
  wisp: require("~assets/window/wisp.webp"),
  glass: require("~assets/window/glass.webp"),
  shade: require("~assets/window/shade.webp"),
  revealDim: require("~assets/window/reveal-dim.webp"),
  revealLit: require("~assets/window/reveal-lit.webp"),
  wallDim: require("~assets/window/wall-dim.webp"),
  wallLit: require("~assets/window/wall-lit.webp"),
  wallSoft: require("~assets/window/wall-soft.webp"),
  glow: require("~assets/window/glow.webp"),
} satisfies Record<string, ImageSourcePropType>;

export type Art = keyof typeof FILES;
export const PICTURES = Object.keys(FILES).length;
const ready = new Map<Art, ImageRef>();
let wanted = false;

/** Opens the pictures while the guest is finding their code, so none of them pops in late. */
export function readyArt() {
  if (wanted) return;
  wanted = true;
  for (const name of Object.keys(FILES) as Art[]) {
    Image.loadAsync(FILES[name])
      .then((ref) => void (wanted && ready.set(name, ref)))
      // Not fatal: the picture is then read when it is first drawn.
      .catch(() => undefined);
  }
}

/** They are large once open and needed once, so let them go. */
export function dropArt() {
  wanted = false;
  ready.clear();
}

export const art = (name: Art) => ready.get(name) ?? FILES[name];
