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

export const space = { xs: 4, s: 8, m: 12, l: 16, gutter: 20, xl: 28, xxl: 44 } as const;
export const radius = { photo: 16, field: 16, panel: 24, sheet: 28, pill: 999 } as const;

/** Every control is at least this tall and wide. */
export const TAP = 48;

export const face = {
  light: "DMSans_300Light",
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
} as const;

export const type = {
  display: { fontFamily: face.bold, fontSize: 32, lineHeight: 37, letterSpacing: -0.9 },
  place: { fontFamily: face.bold, fontSize: 42, lineHeight: 46, letterSpacing: -1.4 },
  title: { fontFamily: face.bold, fontSize: 25, lineHeight: 30, letterSpacing: -0.6 },
  heading: { fontFamily: face.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  row: { fontFamily: face.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3 },
  body: { fontFamily: face.regular, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  strong: { fontFamily: face.semibold, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  label: { fontFamily: face.semibold, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  small: { fontFamily: face.regular, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  smallStrong: { fontFamily: face.semibold, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  /** The site's headline and its small label above it. */
  headline: { fontFamily: face.bold, fontSize: 33, lineHeight: 37, letterSpacing: -1 },
  door: { fontFamily: face.light, fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
  kicker: { fontFamily: face.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 1 },
  tab: { fontFamily: face.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0 },
} as const;

export type TypeName = keyof typeof type;
