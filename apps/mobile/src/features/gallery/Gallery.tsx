import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, FlatList, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { splitName, type CatalogueTrip } from "~/lib/trips";
import { FADE, RETURN, TRAVEL } from "~/theme/motion";
import { color, space } from "~/theme/tokens";
import { RoundButton } from "~/ui/Button";
import { Txt } from "~/ui/Txt";
import { flyingPhoto, landedPhoto } from "./flight";
import { ZoomPhoto } from "./ZoomPhoto";

/**
 * Every photo of a trip, full screen. The one that was tapped grows out of the
 * trip page and shrinks back into it. Swipe between them, pinch or double tap to
 * look closer, pull down to put it away.
 */
export function Gallery({ trip, start }: { trip: CatalogueTrip; start: number }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  const [flight] = useState(() => flyingPhoto(trip.slug));
  useEffect(landedPhoto, []);
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [bare, setBare] = useState(false);
  const t = useSharedValue(0);
  const pull = useSharedValue(0);
  const leaving = useRef(false);

  useEffect(() => {
    t.set(calm ? withTiming(1, FADE) : withSpring(1, TRAVEL));
  }, [calm, t]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const gone = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/trip/[slug]", params: { slug: trip.slug } }));
    const done = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(gone);
    };
    t.set(calm ? withTiming(0, FADE, done) : withSpring(0, RETURN, done));
    pull.set(withSpring(0, RETURN));
  }, [calm, pull, t, trip.slug]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close])
  );

  const ground = useAnimatedStyle(() => ({ opacity: t.get() * (1 - Math.min(0.75, Math.abs(pull.get()) / (height * 0.6))) }));
  const chrome = useAnimatedStyle(() => ({ opacity: t.get() * (1 - Math.min(1, Math.abs(pull.get()) / 90)) }));
  const { place } = splitName(trip.name);
  const photo = trip.photos[index];

  return (
    <View style={styles.fill} accessibilityViewIsModal>
      <StatusBar style="light" hidden={bare} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} />
      <FlatList
        data={trip.photos}
        keyExtractor={(p) => p.src}
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={start}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        initialNumToRender={1}
        windowSize={3}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <ZoomPhoto
            photo={item}
            t={t}
            pull={pull}
            /* Only the photo that is up travels; it goes home to where the trip page shows its photo. */
            hero={i === index && !calm ? (flight?.hero ?? null) : null}
            onZoom={setZoomed}
            onTap={() => setBare(!bare)}
            onClose={close}
            current={i === index}
            zoomed={zoomed && i === index}
          />
        )}
      />
      {bare ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, chrome]} pointerEvents="box-none">
          <View style={[styles.top, { paddingTop: insets.top + space.s }]} pointerEvents="box-none">
            <RoundButton icon="close" label="Close the photos" on="photo" onPress={close} />
            <Txt as="label" tone="cream" style={styles.count} accessibilityLabel={`Photo ${index + 1} of ${trip.photos.length}`}>
              {index + 1} of {trip.photos.length}
            </Txt>
            <View style={styles.balance} />
          </View>
          <View style={[styles.foot, { paddingBottom: insets.bottom + space.l }]} pointerEvents="none">
            <Txt as="small" tone="cream" style={styles.caption}>
              {photo && !/, photo \d+$/.test(photo.alt) ? photo.alt : place}
            </Txt>
          </View>
        </Animated.View>
      )}
    </View>
  );
}


const styles = StyleSheet.create({
  fill: { flex: 1 },
  ground: { backgroundColor: "#141217" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.gutter },
  count: { fontVariant: ["tabular-nums"], color: color.cream },
  balance: { width: 44 },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, alignItems: "center" },
  caption: { textAlign: "center", maxWidth: 420 },
});
