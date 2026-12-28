import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { MERCH, type MerchItem } from "@/data/merch";
import { Section, SitePhoto, Ticks } from "~/features/site/kit";
import { SitePage } from "~/features/site/SitePage";
import { Pinboard } from "~/features/shop/ShopList";
import { rupees } from "~/lib/money";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Pills } from "~/ui/Pills";
import { Notice } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function ShopItemScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const item = MERCH.find((m) => m.slug === slug);
  if (item) return <Item key={item.slug} item={item} />;
  return (
    <SitePage title="Shop" home="/shop" hero={null}>
      <Notice title="That piece isn’t here any more." text="The rest of the collection is.">
        <Button label="See the shop" onPress={() => router.replace("/shop")} />
      </Notice>
    </SitePage>
  );
}

function Item({ item }: { item: MerchItem }) {
  const { width } = useWindowDimensions();
  const wide = width - space.gutter * 2;
  const [size, setSize] = useState(item.sizes[Math.floor(item.sizes.length / 2)] ?? "");
  const [page, setPage] = useState(0);
  const like = [...MERCH.filter((m) => m.category === item.category && m.slug !== item.slug), ...MERCH.filter((m) => m.category !== item.category)].slice(0, 4);
  return (
    <SitePage
      title={item.name}
      home="/shop"
      hero={
        <View style={styles.top}>
          <ScrollView horizontal pagingEnabled scrollEnabled={item.images.length > 1} showsHorizontalScrollIndicator={false} style={[styles.photos, { width: wide }]} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / wide))}>
            {item.images.map((src, i) => (
              <SitePhoto key={src} path={src} alt={`${item.name}, view ${i + 1}`} style={{ width: wide, height: wide * 1.15 }} />
            ))}
          </ScrollView>
          {item.images.length > 1 ? (
            <View style={styles.dots}>
              {item.images.map((src, i) => (
                <View key={src} style={[styles.dot, i === page && styles.dotOn]} />
              ))}
            </View>
          ) : null}
          <View>
            <Txt as="headline" accessibilityRole="header">
              {item.name}
            </Txt>
            <Txt as="heading" style={styles.price}>
              {rupees(item.price)}
            </Txt>
            <Txt as="small" tone="muted">
              Inclusive of all taxes
            </Txt>
          </View>
          <Txt tone="soft">{item.blurb}</Txt>
          <Txt>
            <Txt tone="muted">Colour: </Txt>
            {item.colour}
          </Txt>
          <Pills label="Size" options={item.sizes.map((s) => ({ value: s, label: s }))} value={size} onChange={setSize} />
          <Button label="Coming soon" disabled onPress={() => {}} hint="The shop isn’t open yet" />
          <Ticks rows={item.details} />
        </View>
      }
    >
      <Section lead="You may" rest="also like." quiet>
        <View style={styles.pull}>
          <Pinboard items={like} />
        </View>
      </Section>
    </SitePage>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.gutter, paddingTop: space.s, paddingBottom: 44, gap: space.gutter },
  photos: { borderRadius: 24 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: -space.s },
  dot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: color.paperLine },
  dotOn: { backgroundColor: color.action },
  price: { marginTop: space.s },
  pull: { marginHorizontal: -space.gutter },
});
