/**
 * One X Destiny values for the app, the same ones the site uses
 * (src/app/globals.css). Named by the job they do, not by how they look.
 */
export const color = {
  surface: "#fffdf9",
  sunk: "#f7efe4",
  cream: "#fff6ea",
  creamDim: "rgba(255, 246, 234, 0.82)",
  line: "#ebe1d3",
  ink: "#27262d",
  inkSoft: "#3f3d45",
  inkMuted: "#65626e",
  action: "#c42746",
  actionPressed: "#a81c38",
  onAction: "#ffffff",
  ok: "#2f5f3d",
  warn: "#8f6418",
  /** Moments: exploring, we need you, booked, all set. */
  sky: "#bfe0e6",
  rose: "#f7c9d1",
  honey: "#fbe6bd",
  sage: "#cfe3d2",
  scrim: "rgba(24, 22, 28, 0.52)",
  /** Round controls that sit on a photo. */
  onPhoto: "rgba(24, 22, 28, 0.42)",
  /** The site's own paper: the pages that are the same on both sit on it. */
  paper: "#fff6ea",
  paperDeep: "#f7ecdf",
  paperLine: "#e0d2c0",
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 14, gutter: 16, xl: 22, xxl: 36 } as const;
export const radius = { photo: 14, field: 12, panel: 18, sheet: 24, pill: 999 } as const;

/** Every control is at least this tall and wide. */
export const TAP = 44;

export const face = {
  light: "DMSans_300Light",
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
} as const;

/** Sized like the travel and food apps guests already use every day: 15 to read, 13 for the small print. */
export const type = {
  display: { fontFamily: face.bold, fontSize: 26, lineHeight: 31, letterSpacing: -0.7 },
  place: { fontFamily: face.bold, fontSize: 32, lineHeight: 36, letterSpacing: -1 },
  title: { fontFamily: face.bold, fontSize: 20, lineHeight: 25, letterSpacing: -0.4 },
  heading: { fontFamily: face.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
  row: { fontFamily: face.bold, fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  body: { fontFamily: face.regular, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  strong: { fontFamily: face.semibold, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  label: { fontFamily: face.semibold, fontSize: 14, lineHeight: 19, letterSpacing: 0 },
  small: { fontFamily: face.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  smallStrong: { fontFamily: face.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  /** The site's headline and its small label above it. */
  headline: { fontFamily: face.bold, fontSize: 26, lineHeight: 30, letterSpacing: -0.7 },
  door: { fontFamily: face.light, fontSize: 22, lineHeight: 27, letterSpacing: -0.4 },
  kicker: { fontFamily: face.semibold, fontSize: 11, lineHeight: 15, letterSpacing: 0.9 },
  tab: { fontFamily: face.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0 },
} as const;

export type TypeName = keyof typeof type;
