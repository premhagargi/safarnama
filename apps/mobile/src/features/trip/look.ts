import { StyleSheet } from "react-native";
import { color, face } from "~/theme/tokens";

/**
 * How the site's trip page looks on a phone, measured there (src/components/trip/TripDetail.tsx
 * on main): its cream page, its type sizes and its spacing. Change one, change both.
 */
export const SIDE = 20;
/** Between one section and the next, and from a section's title to what it holds. */
export const BETWEEN = 48;
export const UNDER = 16;

export const paper = {
  card: color.surface,
  /** Fills on the page, like a photo's place before it loads. */
  deep: "#f2e6d7",
  /** The deeper crimson, for small marks on cream. */
  mark: "#b31e3c",
} as const;

export const look = StyleSheet.create({
  name: { fontFamily: face.bold, fontSize: 32, lineHeight: 35, letterSpacing: -0.64, color: color.ink },
  title: { fontFamily: face.bold, fontSize: 26, lineHeight: 30, letterSpacing: -0.39, color: color.ink },
  day: { fontFamily: face.bold, fontSize: 22, lineHeight: 27.5, letterSpacing: 0, color: color.ink },
  /** Small capitals over a fact. */
  meta: { fontFamily: face.medium, fontSize: 12, lineHeight: 14.4, letterSpacing: 0.72, textTransform: "uppercase", fontVariant: ["tabular-nums"], color: color.inkMuted },
  fact: { fontFamily: face.bold, fontSize: 17, lineHeight: 27.2, color: color.ink },
  lead: { fontFamily: face.regular, fontSize: 17, lineHeight: 26.4, color: color.inkSoft },
  /** Long reading, with more air. */
  read: { fontFamily: face.regular, fontSize: 17, lineHeight: 29.75, color: color.inkSoft },
  text: { fontFamily: face.regular, fontSize: 16, lineHeight: 25.6, color: color.inkMuted },
  textBold: { fontFamily: face.bold, fontSize: 16, lineHeight: 25.6, color: color.ink },
  question: { fontFamily: face.semibold, fontSize: 16, lineHeight: 25.6, color: color.ink },
  small: { fontFamily: face.regular, fontSize: 14, lineHeight: 20.3, color: color.inkMuted },
  smallSoft: { fontFamily: face.regular, fontSize: 14, lineHeight: 20.3, color: color.inkSoft },
  smallBold: { fontFamily: face.bold, fontSize: 14, lineHeight: 20.3, color: color.ink },
  pill: { fontFamily: face.semibold, fontSize: 14, lineHeight: 20.3, color: color.ink },
  note: { fontFamily: face.regular, fontSize: 13, lineHeight: 20.8, color: color.inkMuted },
  noteBold: { fontFamily: face.semibold, fontSize: 13, lineHeight: 20.8, color: color.ink },
  tabular: { fontVariant: ["tabular-nums"] },
  /** The site's underline sits clear of the letters, which a phone's own underline can't. */
  underlined: { alignSelf: "flex-start", borderBottomWidth: 1.25, borderBottomColor: color.ink },
});
