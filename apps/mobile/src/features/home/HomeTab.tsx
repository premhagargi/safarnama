import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DESTINATIONS } from "@/data/destinations";
import { STORIES } from "@/data/stories";
import { dateSpan } from "@/lib/leave";
import { explain } from "~/lib/api";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { openPage } from "~/lib/openPage";
import { useCity } from "~/lib/prefs";
import { usePull } from "~/lib/pull";
import { useGuest } from "~/lib/session";
import { nextOffer, upcoming } from "~/lib/trips";
import { between } from "~/morph/math";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Fold } from "~/ui/Fold";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { useParts } from "~/ui/later";
import { Ghost, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";
import { EnquiryForm } from "../ask/EnquiryForm";
import { useBarRoom } from "../bar/room";
import { withGuest } from "../signin/ask";
import { CardTurn } from "../site/CardTurn";
import { Frame, Headline, Ledger, LinkArrow, Panel, PaperPill, Section } from "../site/kit";
import { ScrollProvider } from "../site/scroll";
import { usePast } from "../site/SitePage";
import { StoryCard } from "../stories/StoryCard";
import { TripCard } from "../TripCard";
import { DOORS, PROMISES, QUESTIONS } from "./content";
import { HomeHero, useHeroHeight } from "./HomeHero";
import { JoinSteps } from "./JoinSteps";
import { SiteFoot } from "./SiteFoot";

const go = (to: Href) => () => router.push(to);

/** The site's home page, section by section and in its order. */
export default function HomeTab() {
  const room = useBarRoom();
  const tall = useHeroHeight();
  const client = useQueryClient();
  const { top } = useSafeAreaInsets();
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  const joinTop = useSharedValue(0);
  const dark = usePast(tall - top - 60, scroll);
  const { pulling, refresh } = usePull(() => Promise.all([client.refetchQueries({ queryKey: ["catalogue"] }, { throwOnError: true }), client.refetchQueries({ queryKey: ["live"] }, { throwOnError: true })]));
  const card = useSampleCard();
  // The photo and the next trips fill the first screens. The sections under them are built after, one at a time.
  const parts = useParts(8, 1);

  return (
    <ScrollProvider value={scroll}>
      <View style={styles.page}>
        <StatusBar style={dark ? "dark" : "light"} />
        <KeyboardAwareScrollView
          bottomOffset={96}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={color.cream} colors={[color.action]} progressViewOffset={top + 48} />}
        >
          <HomeHero />
          <Upcoming />

          {parts > 1 ? (
            <Section kicker="What we do" lead="Three ways to" rest="travel with us." intro="Join a tour or book a vacation. The club follows.">
              <View>
                {DOORS.map((d, i) => (
                  <Press key={d.title} onPress={go(d.to)} give={0.985} accessibilityLabel={`${d.title}. ${d.line}`} style={[styles.door, i > 0 && styles.doorRule]}>
                    <Image source={d.photo} style={styles.doorPhoto} contentFit="cover" />
                    <View style={styles.doorWords}>
                      <View style={styles.doorName}>
                        <Txt as="door">{d.title}</Txt>
                        <Icon name="chevronRight" size={18} color={color.inkMuted} />
                      </View>
                      <Txt as="label" tone="soft" style={styles.doorLine}>
                        {d.line}
                      </Txt>
                      <Txt as="small" tone="muted">
                        {d.meta}
                      </Txt>
                    </View>
                  </Press>
                ))}
              </View>
            </Section>
          ) : null}

          {parts > 2 ? (
            <Section kicker="Joining" lead="The club is" rest="earned, not bought." onTop={(y) => joinTop.set(y)}>
              <JoinSteps sectionTop={joinTop} />
              <Join />
            </Section>
          ) : null}

          {parts > 3 ? (
            <Section deep kicker="At the end" lead="A card with" rest="your name on it." intro="Every destination has a number. On the last night, your host gives you a card with that number, your name and your dates. It’s yours to keep.">
              {card.place ? <CardTurn place={card.place} trip={card.trip} tripName="The High Desert" dates={card.dates} from="Delhi" /> : null}
              <LinkArrow label="How the card works" onPress={go("/about")} />
            </Section>
          ) : null}

          {parts > 4 ? (
            <Section kicker="What you get" lead="What you can" rest="count on." quiet>
              <Ledger rows={PROMISES} strong />
            </Section>
          ) : null}

          {parts > 5 ? (
            <Section kicker="Stories" lead="Read before" rest="you go." quiet>
              {STORIES.slice(0, 3).map((s) => (
                <StoryCard key={s.slug} story={s} list="home" />
              ))}
              <LinkArrow tone="ink" label="All stories" onPress={go("/stories")} />
            </Section>
          ) : null}

          {parts > 6 ? (
            <Section kicker="Before you ask" lead="Common" rest="questions." quiet>
              <View>
                {QUESTIONS.map((f) => (
                  <Fold key={f.q} title={f.q} plus>
                    <Txt tone="soft">{f.a}</Txt>
                  </Fold>
                ))}
              </View>
              <View style={styles.pills}>
                <PaperPill label="Help" onPress={go("/help")} />
                <PaperPill label="Cancellation policy" onPress={() => void openPage("policies/cancellation")} />
              </View>
            </Section>
          ) : null}

          {parts > 7 ? (
            <Section deep kicker="Ask us" lead="Not sure" rest="where to go?" intro="Tell us what you like and when you’re free. A real person replies, usually within a day.">
              <Panel style={styles.form}>
                <EnquiryForm from="home" />
              </Panel>
            </Section>
          ) : null}

          {parts > 7 ? <SiteFoot room={room} /> : <View style={{ height: 600 }} />}
        </KeyboardAwareScrollView>
        <HomeBar scroll={scroll} turn={tall - top - 60} />
      </View>
    </ScrollProvider>
  );
}

/** On the photo at first, then on paper once the page has passed it. */
function HomeBar({ scroll, turn }: { scroll: ReturnType<typeof useSharedValue<number>>; turn: number }) {
  const { top } = useSafeAreaInsets();
  const guest = useGuest();
  const solid = useAnimatedStyle(() => ({ opacity: between(scroll.get(), turn - 24, turn + 8) }));
  const onPhoto = useAnimatedStyle(() => ({ opacity: 1 - between(scroll.get(), turn - 24, turn + 8) }));
  const account = () => (guest ? router.navigate("/account") : withGuest("account"));
  const face = (ink: string, logo: number) => (
    <>
      <Icon name="menu" size={20} color={ink} />
      <Image source={logo} style={styles.logo} contentFit="contain" />
      <View style={styles.fill} />
      <Txt as="label" maxFontSizeMultiplier={1.2} style={{ color: ink }}>
        {guest ? "Account" : "Log in"}
      </Txt>
    </>
  );
  return (
    <View style={[styles.bar, { height: top + 60, paddingTop: top }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.ground, solid]} />
      <Animated.View style={[styles.face, { top }, onPhoto]} pointerEvents="none">
        {face(color.cream, require("~assets/logo-light.png") as number)}
      </Animated.View>
      <Animated.View style={[styles.face, { top }, solid]} pointerEvents="none">
        {face(color.ink, require("~assets/logo-dark.png") as number)}
      </Animated.View>
      <Press onPress={() => router.push("/menu")} give={1} accessibilityLabel="Menu" style={styles.menuHit} />
      <View style={styles.fill} />
      <Press onPress={account} give={1} accessibilityLabel={guest ? "Your account" : "Log in"} style={styles.accountHit} />
    </View>
  );
}

function Join() {
  const guest = useGuest();
  return (
    <View style={styles.pills}>
      <Button label="Join the club" onPress={() => router.push("/club")} />
      {guest ? null : <PaperPill label="Already travelled? Sign in" onPress={() => withGuest("account")} />}
    </View>
  );
}

/** The Spiti card on the site's home page, with that trip's own next dates. */
function useSampleCard() {
  const { data } = useCatalogue();
  const live = useLive();
  const place = DESTINATIONS.find((d) => d.slug === "spiti") ?? DESTINATIONS[0];
  const trip = data?.trips.find((t) => t.destination === place?.slug);
  const next = trip ? nextOffer(trip, "delhi", live) : null;
  return { place, trip, dates: next ? dateSpan(next.departure.start, next.departure.end, false) : "Your dates" };
}

/** The next six departures, side by side. */
function Upcoming() {
  const { width, ratio } = useFrame();
  const { width: screen } = useWindowDimensions();
  const catalogue = useCatalogue();
  const live = useLive();
  const city = useCity();
  const wide = Math.min(Math.round(screen * 0.79), 340);
  const next = catalogue.data ? upcoming(catalogue.data.trips, city, live).slice(0, 6) : [];
  if (catalogue.data && next.length === 0) return null;
  return (
    <View style={[styles.upcoming, { width }]}>
      <View style={styles.inset}>
        <Headline lead="Upcoming trips," rest={"\non fixed dates."} size={27} />
        <Txt tone="muted">Small groups that travel together. Open a trip to see the seats still free.</Txt>
        <View style={styles.pills}>
          <PaperPill label="All tours" onPress={go("/tours")} />
          <PaperPill label="All vacations" onPress={go("/vacations")} />
        </View>
      </View>
      {catalogue.data ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={wide + space.m} contentContainerStyle={styles.rail}>
          {next.map((o) => (
            <TripCard key={o.trip.slug} offer={o} live={live} list="home" width={wide} />
          ))}
        </ScrollView>
      ) : catalogue.isError ? (
        <Trouble title="We couldn’t load the trips." text={explain(catalogue.error)} onRetry={() => void catalogue.refetch()} busy={catalogue.isFetching} />
      ) : (
        <View style={styles.rail} accessible accessibilityRole="progressbar" accessibilityLabel="Loading trips">
          {[0, 1].map((n) => (
            <Frame key={n} style={{ width: wide }}>
              <Ghost style={{ height: (wide - 14) / ratio, borderRadius: 20 }} />
              <View style={styles.ghostBody}>
                <Ghost style={{ height: 16, width: "64%" }} />
                <Ghost style={{ height: 44, width: "100%" }} />
              </View>
            </Frame>
          ))}
        </View>
      )}
      <View style={[styles.inset, styles.links]}>
        <LinkArrow label="See all upcoming departures" onPress={go("/search")} />
        <Press onPress={go("/from")} give={0.985} accessibilityLabel="Short on leave? See trips by how many days off they take from your city" style={styles.leave}>
          <Icon name="calendar" size={20} color={color.inkSoft} />
          <View style={styles.fill}>
            <Txt as="strong">Short on leave?</Txt>
            <Txt as="small" tone="soft">
              Trips sorted by the days off they take
            </Txt>
          </View>
          <Icon name="chevronRight" size={18} color={color.inkSoft} />
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  fill: { flex: 1 },
  bar: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", paddingHorizontal: space.s },
  ground: { backgroundColor: color.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.paperLine },
  face: { position: "absolute", left: space.gutter, right: space.gutter, height: 52, flexDirection: "row", alignItems: "center", gap: space.l },
  logo: { width: 94, height: 26 },
  menuHit: { width: 134, height: 48 },
  accountHit: { width: 80, height: 48 },
  upcoming: { paddingTop: 32, paddingBottom: 30, gap: space.xl },
  inset: { paddingHorizontal: space.gutter, gap: space.m },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: space.m, alignItems: "center" },
  rail: { flexDirection: "row", paddingHorizontal: space.gutter, gap: space.m, paddingBottom: space.m },
  ghostBody: { padding: space.m, gap: space.l },
  links: { gap: space.l },
  leave: { flexDirection: "row", alignItems: "center", gap: space.m, padding: space.l, borderRadius: radius.field, backgroundColor: color.sky },
  door: { flexDirection: "row", gap: space.l, alignItems: "center", paddingVertical: space.l },
  doorRule: { borderTopWidth: 1, borderTopColor: color.paperLine },
  doorPhoto: { width: 84, height: 104, borderRadius: 14, backgroundColor: color.paperDeep },
  doorWords: { flex: 1, gap: 6 },
  doorName: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  doorLine: { fontFamily: "DMSans_400Regular" },
  form: { paddingHorizontal: space.l },
});
