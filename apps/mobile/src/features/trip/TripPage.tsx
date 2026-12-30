import { StatusBar } from "expo-status-bar";
import { useRef, useState } from "react";
import { StyleSheet, View, type HostInstance } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { nextOffer, openCities, openDates, type CatalogueTrip, type OriginCity } from "~/lib/trips";
import { between } from "~/morph/math";
import { useDragBack, useMorph } from "~/morph/target";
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
import { LIP } from "../TripPhoto";
import { useParts } from "~/ui/later";

export function TripPage({ trip, first, from = null }: { trip: CatalogueTrip; first?: string; from?: OriginCity | null }) {
  const insets = useSafeAreaInsets();
  const { hero } = useFrame();
  const { t, scroll, close, settled } = useMorph();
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
  // The photo and the first facts come up on the tap itself. The rest of a long page is built once the photo
  // has landed, a part at a time, so neither the tap nor the move waits for it.
  const parts = useParts(8, 0, settled);
  const barHeight = insets.top + 60;
  // Where the page's own ground comes up under the bar, and where the name under the photo goes behind it.
  const turn = hero - barHeight - LIP - 30;
  const past = hero - barHeight + 44;

  const list = useAnimatedRef<Animated.ScrollView>();
  const reviews = useRef<HostInstance>(null);
  /** The rating at the top goes to what guests said, just under the bar. Tapped before that part is built, it waits for it. */
  const toReviews = (tries = 12) => {
    if (reviews.current) reviews.current.measureInWindow((_x, y) => list.current?.scrollTo({ y: scroll.get() + y - barHeight + 20, animated: true }));
    else if (tries > 0) setTimeout(() => toReviews(tries - 1), 100);
  };

  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  // The top bar takes the trip's name once the photo has gone, and the clock turns dark with it.
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn, turn + 36) }));
  const named = useAnimatedStyle(() => ({ opacity: between(scroll.get(), past, past + 24) }));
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
            <TripHero trip={trip} />
            {/* Under the photo, the site's trip page in its own order (TripDetail.tsx on main). */}
            <TripHeader trip={trip} city={city} cities={cities} onCity={setChosen} onReviews={() => toReviews()} />
            {parts > 0 ? (
              <Animated.View entering={FadeIn.duration(220)}>
                <Section title="Dates">
                  <DateStrip dates={dates} picked={date} onPick={(d) => setPicked(d.departure.id)} trip={trip} city={city} />
                </Section>
              </Animated.View>
            ) : null}
            {parts > 1 ? <TheTrip trip={trip} /> : null}
            {parts > 2 ? <Highlights trip={trip} /> : null}
            {parts > 3 ? <Plan trip={trip} city={city} /> : null}
            {parts > 4 ? (
              <View ref={reviews} collapsable={false}>
                <Reviews slug={trip.slug} />
              </View>
            ) : null}
            {parts > 5 ? <WhatsIncluded trip={trip} /> : null}
            {parts > 6 ? <Questions trip={trip} /> : null}
            {parts > 7 ? <Also trip={trip} /> : null}
          </Animated.ScrollView>
        </GestureDetector>

        <View style={[styles.top, { height: barHeight, paddingTop: insets.top + space.s }]} pointerEvents="box-none">
          <Animated.View style={[StyleSheet.absoluteFill, styles.solid, solid]} pointerEvents="none" />
          <Animated.View style={[styles.buttons, chrome]} pointerEvents="box-none">
            <RoundButton icon="arrowLeft" label="Back" on={dark ? "page" : "photo"} onPress={close} />
            <Animated.View style={[styles.name, named]} pointerEvents="none">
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
