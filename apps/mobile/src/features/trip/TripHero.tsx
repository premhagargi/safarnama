import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CatalogueTrip } from "~/lib/trips";
import { between } from "~/morph/math";
import { Arrive, ToPhoto, ToText, useMorph } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import type { offerWords } from "../OfferWords";
import { SIDE } from "./look";
import { LIP, PageLip, TopShade, TripPhoto } from "../TripPhoto";
import { liftPhoto } from "../gallery/flight";

/** Half the screen of photo, with the trip's name and dates on its own soft lower edge. Swipe for more, tap for the gallery. */
export function TripHero({ trip, words }: { trip: CatalogueTrip; words: ReturnType<typeof offerWords> }) {
  const { width, hero } = useFrame();
  const { top } = useSafeAreaInsets();
  const { t, flight, ready } = useMorph();
  const [page, setPage] = useState(0);
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => x.set(e.contentOffset.x));
  // The soft edge was already on the big card; from a small one it comes in on the way.
  const arriving = flight?.parts.photo?.look.soft ? undefined : t;
  // The card shows the first photo, so that is the one that travels home.
  const homeward = useAnimatedStyle(() => ({ opacity: x.get() < 1 ? 0 : 1 - between(t.get(), 0.55, 0.95) }));
  const cover = trip.photos[0];
  if (!cover) return null;

  const openGallery = (index: number) => {
    liftPhoto({ slug: trip.slug, index, hero });
    router.push({ pathname: "/gallery/[slug]", params: { slug: trip.slug, at: String(index) } });
  };

  return (
    <View style={{ width, height: hero, zIndex: 1 }}>
      <ToPhoto style={StyleSheet.absoluteFill}>
        <Animated.ScrollView
          horizontal
          pagingEnabled
          bounces={false}
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          accessibilityLabel={`${trip.photos.length} photos of ${words.place}`}
        >
          {trip.photos.map((photo, i) => (
            <Press key={photo.src} give={1} onPress={() => openGallery(i)} accessibilityLabel={`Photo ${i + 1} of ${trip.photos.length}: ${photo.alt}`} accessibilityHint="Opens it full screen" style={{ width, height: hero }}>
              {Math.abs(i - page) <= 1 ? <TripPhoto photo={photo} tone={trip.tone} width={width} soft arriving={i === 0 ? arriving : undefined} onReady={i === 0 ? ready : undefined} /> : null}
            </Press>
          ))}
        </Animated.ScrollView>
        <Animated.View style={[StyleSheet.absoluteFill, homeward]} pointerEvents="none">
          <TripPhoto photo={cover} tone={trip.tone} width={width} soft arriving={arriving} />
        </Animated.View>
        <TopShade height={top + 76} arriving={arriving} />
        <PageLip arriving={arriving} ground={color.paper} />
      </ToPhoto>

      <View style={styles.words} pointerEvents="box-none">
        <View style={styles.text} pointerEvents="none">
          <ToText part="place" as="place" ink={color.cream} accessibilityRole="header">
            {words.place}
          </ToText>
          {words.tagline ? (
            <Arrive rise={0} after={0.8} style={styles.tagline}>
              <Txt as="strong" tone="cream">
                {words.tagline}
              </Txt>
            </Arrive>
          ) : null}
          <ToText part="dates" as="strong" ink={color.cream}>
            {words.dates}
          </ToText>
          <View style={styles.leave}>
            <ToText part="leave" as="body" ink={color.cream}>
              {words.leave}
            </ToText>
            <Arrive rise={0}>
              <Txt tone="cream">{words.over}</Txt>
            </Arrive>
          </View>
        </View>
        {trip.photos.length > 1 ? (
          <Arrive rise={0}>
            <Press onPress={() => openGallery(page)} accessibilityLabel={`See all ${trip.photos.length} photos`} style={styles.count}>
              <Icon name="photos" size={16} color={color.cream} />
              <Txt as="smallStrong" tone="cream" style={styles.number}>
                {page + 1}/{trip.photos.length}
              </Txt>
            </Press>
          </Arrive>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { position: "absolute", left: SIDE, right: SIDE, bottom: LIP + space.m, flexDirection: "row", alignItems: "flex-end", gap: space.m },
  text: { flex: 1 },
  leave: { flexDirection: "row", flexWrap: "wrap", columnGap: 5 },
  tagline: { marginBottom: space.s },
  count: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: color.onPhoto },
  number: { fontVariant: ["tabular-nums"] },
});
