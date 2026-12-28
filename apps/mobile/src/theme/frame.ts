import { PixelRatio, useWindowDimensions } from "react-native";

/**
 * Every trip photo in the app has the same shape: the full-width photo at the
 * top of a trip. It never takes more than half the screen. Because a card is
 * that same shape, only smaller, a photo can travel between screens by scaling
 * evenly, with nothing cropped or laid out again on the way.
 */
export function frameHeight(width: number, height: number): number {
  return Math.round(Math.min(width, height * 0.44));
}

export function useFrame() {
  const { width, height } = useWindowDimensions();
  // To a whole pixel of this screen, so no hairline of photo shows between it and the page.
  const hero = PixelRatio.roundToNearestPixel(frameHeight(width, height));
  return { width, height, hero, ratio: width / hero };
}
