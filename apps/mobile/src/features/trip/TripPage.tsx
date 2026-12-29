import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type HostInstance } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle } from "react-native-reanimated";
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
import { shareTrip } from "./shareTrip";
import { Plan } from "./DayLine";
import { Highlights, Questions, Section, TheTrip, TripHeader, WhatsIncluded } from "./TripDetails";
import { Also, Reviews } from "./TripExtras";
import { TripHero } from "./TripHero";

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

  const [dark, setDark] = useState(false);
  // The photo, name and dates come up on the tap itself; the long rest is built a frame or two later,
  // while the card is already growing into the page, so the tap never waits on it.
  const [rest, setRest] = useState(false);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setRest(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);
  const barHeight = insets.top + 60;
  // Where the name on the photo is about to slide under the bar.
  const turn = hero - barHeight - 196;

  const list = useAnimatedRef<Animated.ScrollView>();
  const reviews = useRef<HostInstance>(null);
  /** The rating at the top goes to what guests said, just under the bar. */
  const toReviews = () => reviews.current?.measureInWindow((_x, y) => list.current?.scrollTo({ y: scroll.get() + y - barHeight + 20, animated: true }));

  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  // The top bar takes the trip's name once the photo has gone, and the clock turns dark with it.
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn, turn + 36) }));
  const chrome = useAnimatedStyle(() => ({ opacity: between(t.get(), 0.3, 0.9) }));
  useAnimatedReaction(
    () => scroll.get() > turn + 18,
    (now, before) => {
      if (now !== before) scheduleOnRN(setDark, now);
    }
  );

  return (
    <GestureDetector gesture={edge}>
      <View style={styles.fill} collapsable={false}>
        <StatusBar style={dark ? "dark" : "light"} />
        <GestureDetector gesture={page}>
          <Animated.ScrollView
            ref={list}
            onScroll={onScroll}
            scrollEventThrottle={16}
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: insets.bottom + 128 }}
          >
            <TripHero trip={trip} words={words} />
            {/* Under the photo, the site's trip page in its own order (TripDetail.tsx on main). */}
            <Arrive>
              <TripHeader trip={trip} city={city} cities={cities} onCity={setChosen} onReviews={toReviews} />
              <Section title="Dates">
                <DateStrip dates={dates} picked={date} onPick={(d) => setPicked(d.departure.id)} trip={trip} city={city} />
              </Section>
              <TheTrip trip={trip} />
            </Arrive>
            {rest ? (
              <Arrive>
                <Highlights trip={trip} />
                <Plan trip={trip} city={city} />
                <View ref={reviews} collapsable={false}>
                  <Reviews slug={trip.slug} />
                </View>
                <WhatsIncluded trip={trip} />
                <Questions trip={trip} />
                <Also trip={trip} />
              </Arrive>
            ) : null}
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
        <PriceBar trip={trip} date={date} city={city} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: space.gutter },
  solid: { backgroundColor: color.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.paperLine },
  buttons: { flexDirection: "row", alignItems: "center", gap: space.s },
  name: { flex: 1, paddingHorizontal: space.xs },
});
