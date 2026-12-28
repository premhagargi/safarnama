import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { nextOffer, openCities, openDates, type CatalogueTrip, type OriginCity } from "~/lib/trips";
import { between } from "~/morph/math";
import { Arrive, useDragBack, useMorph } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { color, space } from "~/theme/tokens";
import { RoundButton } from "~/ui/Button";
import { Txt } from "~/ui/Txt";
import { offerWords } from "../OfferWords";
import { SaveButton } from "../SaveButton";
import { DateStrip } from "./DateStrip";
import { PriceBar } from "./PriceBar";
import { SECTIONS, SectionTabs, type SectionId } from "./SectionTabs";
import { shareTrip } from "./shareTrip";
import { Also, Moments, Reviews } from "./TripExtras";
import { TripFacts } from "./TripFacts";
import { TripHero } from "./TripHero";
import { Included, Plan, Questions, StayAndFood, Why } from "./TripSections";

const TABS_HEIGHT = 52;

export function TripPage({ trip, first, from = null }: { trip: CatalogueTrip; first?: string; from?: OriginCity | null }) {
  const insets = useSafeAreaInsets();
  const { hero } = useFrame();
  const { t, scroll, close } = useMorph();
  const { page, edge } = useDragBack();
  const mine = useCity();
  const live = useLive();
  // The city the tapped card showed, then the guest's own, then wherever this trip still leaves from.
  const cities = openCities(trip, mine, live);
  const [chosen, setChosen] = useState<OriginCity | null>(from);
  const city = chosen && (cities.length === 0 || cities.includes(chosen)) ? chosen : (nextOffer(trip, mine, live)?.city ?? mine);
  const dates = openDates(trip, city, live);
  const [picked, setPicked] = useState(first);
  const date = dates.find((d) => d.departure.id === picked && !d.full) ?? dates.find((d) => !d.full) ?? dates[0];
  const words = offerWords(trip, date);

  const list = useAnimatedRef<Animated.ScrollView>();
  const marks = useRef<Partial<Record<SectionId, number>>>({});
  const [section, setSection] = useState<SectionId>("plan");
  const [dark, setDark] = useState(false);
  const barHeight = insets.top + 60;
  // Where the name on the photo is about to slide under the bar.
  const turn = hero - barHeight - 196;

  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  // The top bar takes the trip's name once the photo has gone, and the clock turns dark with it.
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn, turn + 36) }));
  const chrome = useAnimatedStyle(() => ({ opacity: between(t.get(), 0.3, 0.9) }));
  // A second row of tabs waits under the bar and takes over the moment the first one reaches it.
  const tabsAt = useSharedValue(Infinity);
  const [stuck, setStuck] = useState(false);
  useAnimatedReaction(
    () => scroll.get() >= tabsAt.get() - barHeight,
    (now, before) => {
      if (now !== before) scheduleOnRN(setStuck, now);
    }
  );
  useAnimatedReaction(
    () => scroll.get() > turn + 18,
    (now, before) => {
      if (now !== before) scheduleOnRN(setDark, now);
    }
  );

  const mark = (id: SectionId, e: LayoutChangeEvent) => {
    marks.current[id] = e.nativeEvent.layout.y;
  };
  const body = useRef(0);
  const goTo = (id: SectionId) => {
    const y = marks.current[id];
    if (y === undefined) return;
    setSection(id);
    list.current?.scrollTo({ y: body.current + y - barHeight - TABS_HEIGHT + 1, animated: true });
  };
  const follow = (y: number) => {
    const line = y - body.current + barHeight + TABS_HEIGHT + 40;
    const now = [...SECTIONS].reverse().find((s) => (marks.current[s.id] ?? Infinity) <= line);
    setSection(now?.id ?? "plan");
  };

  return (
    <GestureDetector gesture={edge}>
      <View style={styles.fill} collapsable={false}>
        <StatusBar style={dark ? "dark" : "light"} />
        <GestureDetector gesture={page}>
          <Animated.ScrollView
            ref={list}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onMomentumScrollEnd={(e) => follow(e.nativeEvent.contentOffset.y)}
            onScrollEndDrag={(e) => follow(e.nativeEvent.contentOffset.y)}
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: insets.bottom + 128 }}
          >
            <TripHero trip={trip} words={words} />
            <Arrive>
              <TripFacts trip={trip} />
              <DateStrip dates={dates} picked={date} onPick={(d) => setPicked(d.departure.id)} trip={trip} city={city} cities={cities} onCity={setChosen} />
              <Why trip={trip} />
              <Moments trip={trip} />
            </Arrive>
            <Arrive rise={0} onLayout={(e) => tabsAt.set(e.nativeEvent.layout.y)}>
              <SectionTabs here={section} onPick={goTo} height={TABS_HEIGHT} />
            </Arrive>
            <Arrive onLayout={(e) => (body.current = e.nativeEvent.layout.y)}>
              <View onLayout={(e) => mark("plan", e)}>
                <Plan trip={trip} date={date} />
              </View>
              <View onLayout={(e) => mark("stay", e)}>
                <StayAndFood trip={trip} />
              </View>
              <View onLayout={(e) => mark("included", e)}>
                <Included trip={trip} date={date} />
              </View>
              <View onLayout={(e) => mark("questions", e)}>
                <Questions trip={trip} />
              </View>
              <Reviews slug={trip.slug} />
              <Also trip={trip} />
            </Arrive>
          </Animated.ScrollView>
        </GestureDetector>

        <View style={[styles.top, { height: barHeight, paddingTop: insets.top + space.s }]} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, styles.solid, solid]} pointerEvents="none" />
          <Animated.View style={[styles.buttons, chrome]} pointerEvents="box-none">
            <RoundButton icon="arrowLeft" label="Back" on={dark ? "page" : "photo"} onPress={close} />
            <Animated.View style={[styles.name, solid]} pointerEvents="none">
              <Txt as="heading" numberOfLines={1}>
                {words.place}
              </Txt>
            </Animated.View>
            <SaveButton slug={trip.slug} place={words.place} on={dark ? "page" : "photo"} />
            <RoundButton icon="upload" label={`Share ${words.place}`} on={dark ? "page" : "photo"} onPress={() => void shareTrip(trip)} />
          </Animated.View>
        </View>
        {stuck ? (
          <Animated.View style={[styles.stuck, { top: barHeight }, chrome]}>
            <SectionTabs here={section} onPick={goTo} height={TABS_HEIGHT} />
          </Animated.View>
        ) : null}
        <PriceBar trip={trip} date={date} city={city} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: space.gutter },
  stuck: { position: "absolute", left: 0, right: 0 },
  solid: { backgroundColor: color.surface },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.s },
  name: { flex: 1, paddingHorizontal: space.xs },
});
