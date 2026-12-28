import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { MERCH, MERCH_CATEGORIES, type MerchItem } from "@/data/merch";
import { haptic } from "~/lib/haptics";
import { rupees } from "~/lib/money";
import { color, radius, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { SitePhoto } from "../site/kit";
import { PageHead, SitePage } from "../site/SitePage";

/** Uneven heights give the two columns their pinboard rhythm, as on the site. */
const SHAPES = [4 / 3, 1, 3 / 2, 5 / 4];

export function ShopItem({ item, shape, width }: { item: MerchItem; shape: number; width: number }) {
  return (
    <Press onPress={() => router.push({ pathname: "/shop/[slug]", params: { slug: item.slug } })} give={0.98} accessibilityLabel={`${item.name}, ${rupees(item.price)}. Coming soon`} style={{ width, gap: space.s }}>
      <SitePhoto path={item.images[0] ?? ""} style={{ width, height: width * (SHAPES[shape % SHAPES.length] ?? 1), borderRadius: 22 }} />
      <View style={styles.words}>
        <Txt as="label">{item.name}</Txt>
        <Txt as="small" tone="muted">
          {rupees(item.price)}
        </Txt>
      </View>
    </Press>
  );
}

/** Two columns, each filled in turn, so tall and short pictures sit against each other. */
export function Pinboard({ items, line = false }: { items: MerchItem[]; line?: boolean }) {
  const { width } = useWindowDimensions();
  const wide = (width - space.gutter * 2 - space.m) / 2;
  const sides = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
  return (
    <View style={styles.board}>
      {sides.map((side, s) => (
        <View key={s} style={styles.side}>
          {side.map((item, i) => (
            <View key={item.slug} style={styles.side}>
              {line && s === 1 && i === 2 ? (
                <View style={[styles.say, { width: wide, height: wide * 1.2 }]}>
                  <Txt as="title" tone="cream">
                    Pack light. Come back with more.
                  </Txt>
                </View>
              ) : null}
              <ShopItem item={item} shape={i * 2 + s} width={wide} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** The first collection, to look at. Nothing can be bought yet, on the site or here. */
export function ShopList({ inBar = false }: { inBar?: boolean }) {
  const [kind, setKind] = useState<string>("All");
  const items = kind === "All" ? MERCH : MERCH.filter((m) => m.category === kind);
  return (
    <SitePage title="Shop" inBar={inBar} hero={<PageHead kicker="Collection 01, a preview" lead="Made for" rest="the road." intro="A few well-made things to carry, wear and keep. The shop opens soon." />}>
      <View style={styles.kinds} accessibilityRole="tablist">
        {["All", ...MERCH_CATEGORIES].map((c) => {
          const on = c === kind;
          return (
            <Press
              key={c}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (on) return;
                haptic.tick();
                setKind(c);
              }}
              style={[styles.kind, on && styles.on]}
            >
              <Txt as="label" tone={on ? "cream" : "ink"}>
                {c}
              </Txt>
            </Press>
          );
        })}
      </View>
      <Animated.View key={kind} entering={FadeIn.duration(240)}>
        <Pinboard items={items} line={kind === "All"} />
      </Animated.View>
    </SitePage>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: "row", flexWrap: "wrap", gap: space.s, paddingHorizontal: space.gutter, paddingBottom: space.xl },
  kind: { height: 44, paddingHorizontal: space.gutter, borderRadius: radius.pill, backgroundColor: color.paperDeep, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: color.action },
  board: { flexDirection: "row", gap: space.m, paddingHorizontal: space.gutter },
  side: { gap: space.xl },
  words: { paddingHorizontal: space.xs, gap: 2 },
  say: { borderRadius: 22, backgroundColor: color.action, padding: space.gutter, justifyContent: "flex-end" },
});
