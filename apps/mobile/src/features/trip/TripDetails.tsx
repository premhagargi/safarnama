import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useCatalogue } from "~/lib/catalogue";
import { whenText } from "~/lib/plan";
import { useRating } from "~/lib/reviews";
import type { CatalogueTrip, OriginCity } from "~/lib/trips";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Fold } from "~/ui/Fold";
import { Press } from "~/ui/Press";
import { Star } from "~/ui/Stars";
import { Txt } from "~/ui/Txt";

/*
 * The part of the trip page under the photo, in the site's order and words
 * (src/components/trip/TripDetail.tsx on main): where and what, dates, the trip,
 * highlights, day by day, guests, what's included, questions.
 */

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Section({ title, children, style }: { title: string; children: ReactNode; style?: object }) {
  return (
    <View style={[styles.section, style]}>
      <Txt as="title" accessibilityRole="header">
        {title}
      </Txt>
      {children}
    </View>
  );
}

/** City and region, rating, the two facts that matter first, the one-line promise and the tags. */
export function TripHeader({ trip, city }: { trip: CatalogueTrip; city: OriginCity }) {
  const { data } = useCatalogue();
  const rating = useRating(trip.slug);
  const dest = data?.destinations.find((d) => d.slug === trip.destination);
  const origin = data?.origins.find((o) => o.slug === city)?.name ?? capitalise(city);
  const startsFrom = trip.transit === null ? "Your own way" : origin;
  const tags = [`${capitalise(trip.pace)} pace`, trip.groupSize, ...trip.bestFor.split(",").map((t) => capitalise(t.trim()))].filter(Boolean);
  const facts: [string, string][] = [
    ["Duration", `${trip.days} days · ${trip.nights} nights`],
    ["Starts from", startsFrom],
  ];

  return (
    <View style={styles.header}>
      <View style={styles.where}>
        {dest ? (
          <Txt as="kicker" tone="muted" style={styles.upper}>
            {dest.city}, {dest.region}
          </Txt>
        ) : null}
        <Txt as="display" accessibilityRole="header">
          {trip.name}
        </Txt>
        {rating ? (
          <View style={styles.rating} accessible accessibilityLabel={`Rated ${rating.average.toFixed(1)} out of 5 by ${rating.count} ${rating.count === 1 ? "guest" : "guests"}`}>
            <Star size={14} />
            <Txt as="smallStrong">{rating.average.toFixed(1)}</Txt>
            <Txt as="small" tone="muted">
              · {rating.count} {rating.count === 1 ? "review" : "reviews"}
            </Txt>
          </View>
        ) : null}
      </View>

      <View style={styles.facts}>
        {facts.map(([label, value], i) => (
          <View key={label} style={[styles.fact, i > 0 && styles.factNext]} accessible accessibilityLabel={`${label}: ${value}`}>
            <Txt as="kicker" tone="muted" style={styles.upper}>
              {label}
            </Txt>
            <Txt as="heading" numberOfLines={1}>
              {value}
            </Txt>
          </View>
        ))}
      </View>

      <Txt tone="soft">{trip.subline}</Txt>

      <View style={styles.tags}>
        {tags.map((tag) => (
          <View key={tag} style={styles.tag}>
            <Txt as="smallStrong">{tag}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The first paragraph, then the rest and the curator's note behind Read more. */
export function TheTrip({ trip }: { trip: CatalogueTrip }) {
  const [all, setAll] = useState(false);
  const [lead, ...more] = trip.why;
  const hidden = more.length > 0 || Boolean(trip.curatorNote);
  return (
    <Section title="The trip">
      <Txt tone="soft">{lead}</Txt>
      {all ? (
        <>
          {more.map((p) => (
            <Txt key={p} tone="soft">
              {p}
            </Txt>
          ))}
          {trip.curatorNote ? (
            <View style={styles.quote}>
              <Txt as="heading">“{trip.curatorNote}”</Txt>
              <Txt as="small" tone="muted">
                Curator’s note
              </Txt>
            </View>
          ) : null}
        </>
      ) : null}
      {hidden ? (
        <Press onPress={() => setAll(!all)} accessibilityState={{ expanded: all }} style={styles.more}>
          <Txt as="strong" style={styles.underline}>
            {all ? "Show less" : "Read more"}
          </Txt>
        </Press>
      ) : null}
    </Section>
  );
}

/** Three moments, as cards that slide sideways like the site's on a phone. */
export function Highlights({ trip }: { trip: CatalogueTrip }) {
  const { width } = useWindowDimensions();
  const best = trip.experiences.slice(0, 3);
  if (best.length === 0) return null;
  const card = Math.round(width * 0.72);
  return (
    <View style={styles.section}>
      <Txt as="title" accessibilityRole="header">
        Highlights
      </Txt>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={card + space.m}
        decelerationRate="fast"
        style={styles.bleed}
        contentContainerStyle={styles.rail}
      >
        {best.map((e) => (
          <View key={e.name} style={[styles.card, { width: card }]} accessible accessibilityLabel={`${whenText(e.when)}. ${e.name}. ${e.line}`}>
            <Txt as="smallStrong" tone="muted" style={styles.tabular}>
              {whenText(e.when)}
            </Txt>
            <Txt as="strong">{e.name}</Txt>
            <Txt as="small" tone="soft">
              {e.line}
            </Txt>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Stay, meals, what's in and what isn't, folded like the site's, each with its count. */
export function WhatsIncluded({ trip }: { trip: CatalogueTrip }) {
  const groups: { title: string; items: string[]; text?: string; muted?: boolean }[] = [
    {
      title: "Stay",
      items: [trip.stay.type, trip.stay.name, trip.stay.room, `Check-in ${trip.stay.checkIn.replace(" · ", ", ")}`, `Check-out ${trip.stay.checkOut.replace(" · ", ", ")}`].filter(Boolean),
    },
    { title: "Meals", items: trip.food.detail, text: [`${trip.food.summary}.`, ...trip.food.detail].join(" ") },
    { title: "Included", items: trip.included },
    { title: "Not included", items: trip.excluded, muted: true },
  ];
  return (
    <View style={[styles.section, styles.included]}>
      <View style={styles.rule} />
      <Fold title="What’s included" note={`${trip.included.length} inclusions · stay · meals`} big>
        <View>
          {groups.map((g) => (
            <View key={g.title} style={styles.group}>
              <View style={[styles.count, !g.muted && styles.countOn]}>
                <Txt as="smallStrong" tone={g.muted ? "muted" : "ink"} style={styles.tabular}>
                  {g.items.length}
                </Txt>
              </View>
              <View style={styles.fill}>
                <Txt as="strong">{g.title}</Txt>
                <Txt as="small" tone="muted">
                  {g.text || g.items.join(" · ")}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      </Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.l },
  header: { paddingHorizontal: space.gutter, paddingTop: space.s, gap: space.l },
  where: { gap: space.s },
  upper: { textTransform: "uppercase" },
  rating: { flexDirection: "row", alignItems: "center", gap: 4 },
  facts: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  fact: { flex: 1, minWidth: 0, paddingVertical: space.l, gap: 4 },
  factNext: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: color.line, paddingLeft: space.l },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  tag: { borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, borderRadius: radius.pill, paddingHorizontal: space.l, paddingVertical: 6 },
  quote: { borderLeftWidth: 2, borderLeftColor: color.action, paddingLeft: space.l, gap: space.xs },
  more: { alignSelf: "flex-start", minHeight: TAP, justifyContent: "center" },
  underline: { textDecorationLine: "underline" },
  bleed: { marginHorizontal: -space.gutter },
  rail: { paddingHorizontal: space.gutter, gap: space.m },
  card: { borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, borderRadius: 24, backgroundColor: "#ffffff", padding: space.l, gap: 4 },
  tabular: { fontVariant: ["tabular-nums"] },
  included: { gap: 0 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.line },
  group: { flexDirection: "row", gap: space.m, paddingVertical: space.l, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  count: { width: 36, height: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, alignItems: "center", justifyContent: "center" },
  countOn: { backgroundColor: color.sunk },
  fill: { flex: 1, gap: 2 },
});
