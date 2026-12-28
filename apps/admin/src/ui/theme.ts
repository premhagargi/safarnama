import { useStore } from "~/lib/store";

/** The CRM's own colours, by role. Dark matches the CRM's dark mode. */
const light = {
  canvas: "#f6f5f3",
  surface: "#ffffff",
  raised: "#ffffff",
  sunken: "#f5f5f4",
  line: "#e7e5e4",
  ink: "#1c1917",
  inkSoft: "#44403c",
  muted: "#6b645e",
  accent: "#c42746",
  accentSoft: "rgba(196,39,70,0.10)",
  /** The chosen side of a two-way switch. */
  selected: "#ffffff",
  onAccent: "#ffffff",
  danger: "#b91c1c",
  shadow: "rgba(28,25,23,0.16)",
  dark: false,
};

const dark: typeof light = {
  canvas: "#0f0e0d",
  surface: "#1a1817",
  raised: "#262321",
  sunken: "#36322f",
  line: "#34302e",
  ink: "#f3f1ef",
  inkSoft: "#d6d2ce",
  muted: "#aaa39d",
  accent: "#d23a59",
  accentSoft: "rgba(210,58,89,0.16)",
  selected: "#4a4542",
  onAccent: "#ffffff",
  danger: "#f87171",
  shadow: "rgba(0,0,0,0.5)",
  dark: true,
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useStore((s) => s.theme) === "dark" ? dark : light;
}

export const font = {
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
};
