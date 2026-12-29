import { router } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { measure, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { clock } from "~/lib/plan";
import type { CatalogueTrip, OriginCity } from "~/lib/trips";
import { useMorph } from "~/morph/target";
import { QUICK } from "~/theme/motion";
import { color } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { TripPhoto } from "../TripPhoto";
import { SIDE, look, paper } from "./look";
import { Section } from "./TripDetails";

/** Stops shown on a day card before "See all". */
const PREVIEW = 4;
/** Room on the left for the line and its dots. */
const RAIL = 36;
const DOT = 23;
/** The line runs from the first dot to just above the foot of the last card. */
const FROM = 28;
const TO = 32;
/** Where on the screen the line has got to: the same place as on the site. */
const READING = 0.62;

type Day = CatalogueTrip["itinerary"][number];

/**
 * Day by day, read as a journey: the days run down a line that draws itself as the
 * page scrolls, and a day's dot fills when the line reaches it. Each day opens in full.
 */
export function Plan({ trip, city }: { trip: CatalogueTrip; city: OriginCity }) {
  const { width, height } = useWindowDimensions();
  const { scroll } = useMorph();
  const calm = useReducedMotion();
  const list = useAnimatedRef<Animated.View>();
  const tall = useSharedValue(0);
  /** How far down the list the line has got. */
  const reached = useSharedValue(calm ? 1e6 : 0);
  useAnimatedReaction(
    () => [scroll.get(), tall.get()] as const,
    () => {
      if (calm || !tall.get()) return;
      const at = measure(list);
      if (at) reached.set(height * READING - at.pageY);
    }
  );
  const track = useAnimatedStyle(() => ({ height: Math.max(0, tall.get() - FROM - TO) }));
  const drawn = useAnimatedStyle(() => {
    const whole = Math.max(0, tall.get() - FROM - TO);
    return { height: whole * Math.min(1, Math.max(0, reached.get() / Math.max(1, tall.get()))) };
  });
  const inside = width - SIDE * 2 - RAIL;
  return (
    <Section title="Day by day">
      <Animated.View ref={list} collapsable={false} style={styles.days} onLayout={(e) => tall.set(e.nativeEvent.layout.height)}>
        <Animated.View style={[styles.track, track]} />
        <Animated.View style={[styles.drawn, drawn]} />
        {trip.itinerary.map((day, i) => (
          <DayCard key={day.day} trip={trip} city={city} day={day} index={i} photo={trip.photos.length ? trip.photos[i % trip.photos.length] : undefined} width={inside} reached={reached} />
        ))}
      </Animated.View>
    </Section>
  );
}

function DayCard({ trip, city, day, index, photo, width, reached }: { trip: CatalogueTrip; city: OriginCity; day: Day; index: number; photo?: CatalogueTrip["photos"][number]; width: number; reached: SharedValue<number> }) {
  const top = useSharedValue(1e9);
  // Kept out of the way of a double tap: one day opens once.
  const opened = useRef(0);
  const [more] = useState(() => (day.rows.length > PREVIEW ? `See all ${day.rows.length} stops` : "See the day in full"));
  const open = () => {
    if (Date.now() - opened.current < 600) return;
    opened.current = Date.now();
    router.push({ pathname: "/day/[slug]", params: { slug: trip.slug, at: String(index), from: city } });
  };
  const summary = day.rows.slice(0, PREVIEW).map((r) => `${clock(r.time)}, ${r.title}`);
  return (
    <View onLayout={(e) => top.set(e.nativeEvent.layout.y)}>
      <Dot top={top} reached={reached} />
      <Press onPress={open} give={0.985} accessibilityLabel={`Day ${day.day}. ${day.title}. ${summary.join(". ")}. ${more}`} style={styles.card}>
        {photo ? (
          <View style={[styles.photo, { height: Math.round((width - 2) * 0.4) }]}>
            <TripPhoto photo={photo} tone={trip.tone} width={width} centred />
          </View>
        ) : null}
        <View style={[styles.body, photo && styles.under]}>
          <Txt as="kicker" style={look.meta}>
            Day {day.day}
          </Txt>
          <Txt as="heading" style={look.day}>
            {day.title}
          </Txt>
          <View style={styles.rows}>
            {day.rows.slice(0, PREVIEW).map((row) => {
              const star = row.kind === "experience";
              return (
                <View key={`${row.time}${row.title}`} style={styles.row}>
                  <Txt style={[look.question, styles.stop, look.tabular, styles.time]}>
                    {row.time}
                  </Txt>
                  {star ? <Starred title={row.title} /> : <Txt style={[look.text, styles.stop, styles.soft, styles.what]}>{row.title}</Txt>}
                </View>
              );
            })}
          </View>
          <View style={styles.see}>
            <Txt style={look.smallBold}>{more}</Txt>
            <Icon name="arrowRight" size={14} />
          </View>
        </View>
      </Press>
    </View>
  );
}

/** A highlight, with a star after its last word. Laid out word by word, so the star never drops to a line of its own. */
function Starred({ title }: { title: string }) {
  const words = title.split(" ");
  return (
    <View style={[styles.what, styles.words]}>
      {words.map((word, i) => (
        <View key={i} style={styles.word}>
          <Txt style={[look.textBold, styles.stop]}>{word}</Txt>
          {i === words.length - 1 ? <Icon name="star" size={13} color={color.action} filled /> : null}
        </View>
      ))}
    </View>
  );
}

function Dot({ top, reached }: { top: SharedValue<number>; reached: SharedValue<number> }) {
  const on = useSharedValue(0);
  useAnimatedReaction(
    () => reached.get() >= top.get() + FROM,
    (now, before) => {
      if (now !== before) on.set(withTiming(now ? 1 : 0, QUICK));
    }
  );
  const ring = useAnimatedStyle(() => ({ opacity: on.get() }));
  const core = useAnimatedStyle(() => ({ transform: [{ scale: on.get() }] }));
  return (
    <View style={styles.dot} pointerEvents="none">
      <Animated.View style={[styles.ring, ring]} />
      <Animated.View style={[styles.core, core]} />
    </View>
  );
}

const styles = StyleSheet.create({
  days: { gap: 20, paddingLeft: RAIL },
  track: { position: "absolute", left: DOT / 2 - 0.5, top: FROM, width: 1, backgroundColor: color.paperLine },
  drawn: { position: "absolute", left: DOT / 2 - 1, top: FROM, width: 2, backgroundColor: color.action },
  dot: { position: "absolute", left: -RAIL, top: 18, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2, borderColor: color.paperLine, backgroundColor: color.paper, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", left: -2, right: -2, top: -2, bottom: -2, borderRadius: DOT / 2, borderWidth: 2, borderColor: color.action },
  core: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.action },
  card: { borderRadius: 24, borderWidth: 1, borderColor: color.paperLine, backgroundColor: paper.card, overflow: "hidden" },
  photo: { backgroundColor: paper.deep, overflow: "hidden" },
  body: { paddingHorizontal: 20, paddingVertical: 20, gap: 12 },
  /** Under a photo there is a little more air, as on the site. */
  under: { paddingTop: 32 },
  rows: { gap: 12 },
  row: { flexDirection: "row", gap: 6 },
  stop: { fontSize: 15, lineHeight: 20.6 },
  /** Grows with the guest’s text size, so a time is never cut. */
  time: { minWidth: 48, color: color.inkMuted },
  soft: { color: color.inkSoft },
  what: { flex: 1 },
  words: { flexDirection: "row", flexWrap: "wrap", columnGap: 3.6 },
  word: { flexDirection: "row", alignItems: "center", gap: 4 },
  see: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, paddingTop: 4 },
});
