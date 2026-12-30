import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { splitName, type CatalogueTrip } from "~/lib/trips";
import { between } from "~/morph/math";
import { Arrive, ToPhoto, ToText, useMorph } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { SIDE } from "./look";
import { LIP, PageLip, TopShade, TripPhoto } from "../TripPhoto";
import { liftPhoto } from "../gallery/flight";

/**
 * Half the screen of photo. Swipe for more, tap for the gallery. As on the site, a trip's page keeps
 * its words under the photo. A booking has no other place for its name, so it goes on the soft lower edge.
 */
export function TripHero({ trip, words }: { trip: CatalogueTrip; words?: { place: string; dates: string } }) {
  const { width, hero } = useFrame();
  const { top } = useSafeAreaInsets();
  const { t, flight, ready, settled } = useMorph();
  const [page, setPage] = useState(0);
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => x.set(e.contentOffset.x));
  // A photo that already filled the top of the screen had its shade there. From a card it comes in on the way.
  const arriving = flight?.parts.photo?.look.radius === 0 ? undefined : t;
  const soft = words !== undefined;
  // The card shows the first photo, so that is the one that travels home.
  const homeward = useAnimatedStyle(() => ({ opacity: x.get() < 1 ? 0 : 1 - between(t.get(), 0.55, 0.95) }));
  const cover = trip.photos[0];
  if (!cover) return null;
  const place = words?.place ?? splitName(trip.name).place;
  // The card's own file makes the journey. The sharper one, and the photos beside it, come once it has landed.
  const drawn = settled ? width : 0;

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
          accessibilityLabel={`${trip.photos.length} photos of ${place}`}
        >
          {trip.photos.map((photo, i) => (
            <Press key={photo.src} give={1} onPress={() => openGallery(i)} accessibilityLabel={`Photo ${i + 1} of ${trip.photos.length}: ${photo.alt}`} accessibilityHint="Opens it full screen" style={{ width, height: hero }}>
              {i === 0 || (settled && Math.abs(i - page) <= 1) ? <TripPhoto photo={photo} tone={trip.tone} width={drawn} soft={soft} arriving={i === 0 ? arriving : undefined} onReady={i === 0 ? ready : undefined} /> : null}
            </Press>
          ))}
        </Animated.ScrollView>
        {page > 0 ? (
          <Animated.View style={[StyleSheet.absoluteFill, homeward]} pointerEvents="none">
            <TripPhoto photo={cover} tone={trip.tone} soft={soft} arriving={arriving} />
          </Animated.View>
        ) : null}
        <TopShade height={top + 76} arriving={arriving} />
        <PageLip arriving={arriving} ground={color.paper} />
      </ToPhoto>

      <View style={styles.words} pointerEvents="box-none">
        <View style={styles.text} pointerEvents="none">
          {words ? (
            <>
              <ToText as="place" ink={color.cream} accessibilityRole="header">
                {words.place}
              </ToText>
              <Arrive rise={0} after={0.75}>
                <Txt as="strong" tone="cream">
                  {words.dates}
                </Txt>
              </Arrive>
            </>
          ) : null}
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
  count: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: color.onPhoto },
  number: { fontVariant: ["tabular-nums"] },
});
