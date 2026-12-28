import { Text, type TextProps } from "react-native";
import { color, type, type TypeName } from "~/theme/tokens";

/** Large headings grow less than body text at big text sizes, so a screen stays readable. */
const GROWTH: Partial<Record<TypeName, number>> = { place: 1.15, display: 1.25, title: 1.35, heading: 1.5, row: 1.5, headline: 1.2, door: 1.3, kicker: 1.4, tab: 1.2 };

export const growth = (as: TypeName) => GROWTH[as] ?? 1.8;

export function Txt({ as = "body", tone = "ink", style, ...rest }: TextProps & { as?: TypeName; tone?: "ink" | "soft" | "muted" | "action" | "cream" | "creamDim" | "onAction" | "ok" }) {
  return <Text maxFontSizeMultiplier={growth(as)} {...rest} style={[type[as], { color: TONE[tone] }, style]} />;
}

const TONE = {
  ink: color.ink,
  soft: color.inkSoft,
  muted: color.inkMuted,
  action: color.action,
  cream: color.cream,
  creamDim: color.creamDim,
  onAction: color.onAction,
  ok: color.ok,
} as const;
