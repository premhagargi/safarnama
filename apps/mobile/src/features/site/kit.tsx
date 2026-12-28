/** The site's own page parts, drawn for the phone: its headline, its white framed card, its quiet links. */
import { Image } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SITE_URL } from "~/lib/site";
import { color, face, radius, space, TAP } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { Rise } from "./scroll";

/** "Three ways to travel with us." The second half is crimson, or lighter, as the site has it. */
export function Headline({ lead, rest, quiet = false, on = "paper", size, center = false }: { lead: string; rest?: string; quiet?: boolean; on?: "paper" | "photo"; size?: number; center?: boolean }) {
  const ink = on === "photo" ? color.cream : color.ink;
  return (
    <Txt as="headline" accessibilityRole="header" textBreakStrategy="balanced" lineBreakStrategyIOS="push-out" style={[{ color: ink }, size ? { fontSize: size, lineHeight: Math.round(size * 1.1) } : null, center && styles.center]}>
      {lead}
      {rest ? <Txt as="headline" style={[quiet ? { fontFamily: face.regular, color: ink } : { color: color.action }, size ? { fontSize: size, lineHeight: Math.round(size * 1.1) } : null]}> {rest}</Txt> : null}
    </Txt>
  );
}

export function Kicker({ children, on = "paper" }: { children: string; on?: "paper" | "photo" }) {
  return (
    <Txt as="kicker" style={{ color: on === "photo" ? color.creamDim : color.action, textTransform: "uppercase" }}>
      {children}
    </Txt>
  );
}

/** One part of a page: label, headline, a line under it, then what it holds. */
export function Section({ kicker, lead, rest, quiet, intro, children, deep = false, first = false, style, onTop }: { kicker?: string; lead?: string; rest?: string; quiet?: boolean; intro?: string; children?: ReactNode; deep?: boolean; first?: boolean; style?: StyleProp<ViewStyle>; /** Told where the section starts on the page. */ onTop?: (y: number) => void }) {
  return (
    <Rise onLayout={onTop ? (e) => onTop(e.nativeEvent.layout.y) : undefined} style={[styles.section, deep && styles.deep, !first && styles.ruled, style]}>
      {lead ? (
        <View style={styles.head}>
          {kicker ? <Kicker>{kicker}</Kicker> : null}
          <Headline lead={lead} rest={rest} quiet={quiet} />
          {intro ? <Txt tone="muted">{intro}</Txt> : null}
        </View>
      ) : null}
      {children}
    </Rise>
  );
}

/** The site's white frame around a photo or a panel. */
export function Frame({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.frame, style]}>{children}</View>;
}

/** The same frame with a second line inside it, for words. */
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={styles.frame}>
      <View style={[styles.inner, style]}>{children}</View>
    </View>
  );
}

export function LinkArrow({ label, onPress, tone = "action" }: { label: string; onPress: () => void; tone?: "action" | "ink" }) {
  const ink = tone === "action" ? color.action : color.ink;
  return (
    <Press onPress={onPress} accessibilityRole="link" style={styles.link}>
      <View style={[styles.linkWords, { borderBottomColor: ink }]}>
        <Txt as="label" style={{ color: ink }}>
          {label}
        </Txt>
        <Icon name="arrowRight" size={16} color={ink} />
      </View>
    </Press>
  );
}

/** An outlined pill, for a second choice on paper. */
export function PaperPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={styles.pill}>
      <Txt as="label">{label}</Txt>
    </Press>
  );
}

/** A name and a line, ruled apart, as on the site's lists of promises. */
export function Ledger({ rows, strong = false }: { rows: readonly (readonly [string, string])[]; strong?: boolean }) {
  return (
    <View style={[styles.ledger, strong && styles.ledgerStrong]}>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.entry} accessible>
          <Txt as="row" style={styles.entryName}>
            {k}
          </Txt>
          <Txt tone="muted">{v}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Steps that really are in order, so they carry their number. */
export function Steps({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <View>
      {rows.map(([k, v], i) => (
        <View key={k} style={styles.step} accessible accessibilityLabel={`Step ${i + 1}. ${k}. ${v}`}>
          <View style={styles.stepRail}>
            <View style={styles.stepDot}>
              <Txt as="smallStrong" tone="action">
                {i + 1}
              </Txt>
            </View>
            {i < rows.length - 1 ? <View style={styles.stepLine} /> : null}
          </View>
          <View style={styles.stepWords}>
            <Txt as="row">{k}</Txt>
            <Txt tone="muted">{v}</Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

export function Ticks({ rows, tone = "action" }: { rows: readonly string[]; tone?: "action" | "ok" }) {
  return (
    <View style={styles.ticks}>
      {rows.map((r) => (
        <View key={r} style={styles.tick}>
          <View style={styles.tickMark}>
            <Icon name="check" size={18} color={tone === "ok" ? color.ok : color.action} />
          </View>
          <Txt tone="soft" style={styles.fill}>
            {r}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** A picture that lives on the site. Kept on the phone once seen. */
export function SitePhoto({ path, alt, style, tone = "#d8c7b2" }: { path: string; alt?: string; style?: StyleProp<ViewStyle>; tone?: string }) {
  return (
    <View style={[{ backgroundColor: tone, overflow: "hidden" }, style]} accessible={Boolean(alt)} accessibilityRole={alt ? "image" : undefined} accessibilityLabel={alt}>
      <Image source={`${SITE_URL}${path}`} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} cachePolicy="memory-disk" recyclingKey={path} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: "center" },
  fill: { flex: 1 },
  section: { paddingHorizontal: space.gutter, paddingVertical: 36, gap: space.xl },
  deep: { backgroundColor: color.paperDeep },
  ruled: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.paperLine },
  head: { gap: space.m },
  frame: { padding: 6, borderRadius: 20, backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#f0e4d3", boxShadow: "0 10px 24px -14px rgba(39, 38, 45, 0.22)" },
  inner: { borderRadius: 14, borderWidth: 1, borderColor: "#f0e4d3", backgroundColor: "#fffaf2", padding: space.gutter, gap: space.m },
  link: { minHeight: TAP, justifyContent: "center", alignSelf: "flex-start" },
  linkWords: { flexDirection: "row", alignItems: "center", gap: space.s, borderBottomWidth: 1.5, paddingBottom: 4 },
  pill: { minHeight: TAP, paddingHorizontal: space.gutter, borderRadius: radius.pill, borderWidth: 1.25, borderColor: "#cdbfae", alignItems: "center", justifyContent: "center" },
  ledger: { borderTopWidth: 1, borderTopColor: color.paperLine },
  ledgerStrong: { borderTopColor: color.ink },
  entry: { paddingVertical: space.l, gap: space.xs, borderBottomWidth: 1, borderBottomColor: color.paperLine },
  entryName: { fontFamily: face.semibold },
  step: { flexDirection: "row", gap: space.l },
  stepRail: { alignItems: "center", width: 28 },
  stepDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: color.action, alignItems: "center", justifyContent: "center" },
  stepLine: { flex: 1, width: 1.5, backgroundColor: color.paperLine, marginVertical: 4 },
  stepWords: { flex: 1, paddingTop: 3, paddingBottom: space.xl, gap: space.xs },
  ticks: { gap: space.m },
  tick: { flexDirection: "row", gap: space.m },
  tickMark: { height: 24, justifyContent: "center" },
});
