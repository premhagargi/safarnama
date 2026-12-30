/**
 * Shared element transitions.
 *
 * Opening a trip never swaps the page. The photo and the place's name lift off
 * the card and move to their new spot, while only the new content comes in
 * around them. Back plays the same thing in reverse, onto the same card at the
 * same scroll position. Two things travel and no more: dates and prices flying
 * past each other are hard to follow, and each one is more for a phone to move.
 *
 * How it works: the list stays mounted under the new screen, which is see-through.
 * The parts on the card are measured at the moment of the tap. The new screen
 * draws the same parts in their final place, moved and scaled to sit exactly
 * over the card, and one number (0 to 1) carries them home. Everything on the
 * way is a transform or an opacity, so no layout runs while it moves.
 *
 * Why not Reanimated's own shared transitions: in the version this Expo release
 * ships (4.7) they are still marked experimental, they can't be scrubbed by a
 * finger the way this can, and they do nothing on the web, where we test.
 */
import { useEffect, useRef, type ReactNode } from "react";
import type { HostInstance, StyleProp, TextProps, ViewProps, ViewStyle } from "react-native";
import Animated, { makeMutable, useAnimatedStyle } from "react-native-reanimated";
import { growth } from "~/ui/Txt";
import { type, type TypeName } from "~/theme/tokens";
import type { Box } from "./math";

export type Part = "photo" | "place";

/** How a part looked where it came from. */
export interface Look {
  radius?: number;
  fontSize?: number;
  color?: string;
  /** The photo already had its soft lower edge there. */
  soft?: boolean;
}

export interface Flight {
  source: string;
  parts: Partial<Record<Part, { box: Box; look: Look }>>;
}

const cards = new Map<string, Map<Part, { node: HostInstance; look: Look }>>();
let waiting: Flight | null = null;

/** The card whose parts are away on another screen, so it leaves gaps rather than doubles. */
export const away = makeMutable<string | null>(null);

/** The big card whose photo now lies wholly under the one that is moving, so nothing of it is left behind. */
export const covered = makeMutable<string | null>(null);

export function boxOf(node: HostInstance | null): Box | null {
  const rect = (node as unknown as { getBoundingClientRect?: () => Box } | null)?.getBoundingClientRect?.();
  if (!rect || rect.width === 0 || rect.height === 0) return null;
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

/** Call right before opening the next screen. Measures the card where it stands. */
export function lift(source: string) {
  const parts: Flight["parts"] = {};
  cards.get(source)?.forEach(({ node, look }, part) => {
    const box = boxOf(node);
    if (box) parts[part] = { box, look };
  });
  waiting = parts.photo ? { source, parts } : null;
}

/**
 * What is on its way to the screen being opened. Opened from a link there is nothing, and it just fades in.
 * Reading doesn't take it, because React may render a new screen more than once before showing it.
 */
export const flying = (): Flight | null => waiting;

/** The new screen is up and has its parts. */
export function landed(flight: Flight | null) {
  if (flight && waiting === flight) waiting = null;
}

function useSourcePart(source: string, part: Part, look: Look) {
  const ref = useRef<HostInstance>(null);
  const { radius, fontSize, color, soft } = look;
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const parts = cards.get(source) ?? new Map<Part, { node: HostInstance; look: Look }>();
    parts.set(part, { node, look: { radius, fontSize, color, soft } });
    cards.set(source, parts);
    return () => {
      if (parts.get(part)?.node === node) parts.delete(part);
      if (parts.size === 0 && cards.get(source) === parts) cards.delete(source);
    };
  }, [source, part, radius, fontSize, color, soft]);
  // The big card's photo is the next screen's photo, in the same place. It stays until the new one has faded in
  // over it unseen, so there is never a gap.
  const stays = part === "photo" && soft === true;
  const gone = useAnimatedStyle(() => ({ opacity: (stays ? covered : away).get() === source ? 0 : 1 }));
  return { ref, gone };
}

/** A part of a card that carries over to the screen it opens. */
export function From({ source, part, look = {}, style, children }: { source: string; part: Part; look?: Look; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { ref, gone } = useSourcePart(source, part, look);
  return (
    <Animated.View ref={ref} collapsable={false} style={[style, gone]}>
      {children}
    </Animated.View>
  );
}

/** What sits on a big card's photo and doesn't travel. It goes with the photo it was on. */
export function OnPhoto({ source, style, children, ...rest }: { source: string; style?: StyleProp<ViewStyle>; children: ReactNode } & Pick<ViewProps, "pointerEvents">) {
  const gone = useAnimatedStyle(() => ({ opacity: covered.get() === source ? 0 : 1 }));
  return (
    <Animated.View {...rest} style={[style, gone]}>
      {children}
    </Animated.View>
  );
}

/** The same for a line of text. It hugs its words, so its left edge is the words' left edge. */
export function FromText({ source, part, as, ink, style, children, ...text }: { source: string; part: Part; as: TypeName; ink: string; style?: StyleProp<ViewStyle> } & Omit<TextProps, "style">) {
  const { ref, gone } = useSourcePart(source, part, { fontSize: type[as].fontSize, color: ink });
  return (
    <Animated.View ref={ref} collapsable={false} style={[{ alignSelf: "flex-start" }, style, gone]}>
      <Animated.Text maxFontSizeMultiplier={growth(as)} numberOfLines={1} {...text} style={[type[as], { color: ink }]}>
        {children}
      </Animated.Text>
    </Animated.View>
  );
}
