import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { openPage } from "~/lib/openPage";
import { useCatalogue } from "~/lib/catalogue";
import { useRating } from "~/lib/reviews";
import { isOwnWay, splitName, type CatalogueTrip, type OriginCity } from "~/lib/trips";
import { Arrive, ToText } from "~/morph/target";
import { useFrame } from "~/theme/frame";
import { color, radius } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { askStore } from "~/ui/Select";
import { Slide, Turn } from "~/ui/Slide";
import { Stars } from "~/ui/Stars";
import { Txt } from "~/ui/Txt";
import { BETWEEN, SIDE, UNDER, look, paper } from "./look";

/*
 * The part of the trip page under the photo, in the site's order, words and
 * measurements (src/components/trip/TripDetail.tsx on main): where and what, dates,
 * the trip, highlights, day by day, guests, what's included, questions.
 */

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Section({ title, children, style }: { title: string; children: ReactNode; style?: object }) {
  return (
    <View style={[styles.section, style]}>
      <Txt as="title" accessibilityRole="header" style={look.title}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

/** Underlined words that do something, as the site writes them. */
function Underlined({ label, onPress, expanded }: { label: string; onPress: () => void; expanded?: boolean }) {
  return (
    <Press onPress={onPress} hitSlop={14} accessibilityState={expanded === undefined ? undefined : { expanded }} style={look.underlined}>
      <Txt style={look.smallBold}>{label}</Txt>
    </Press>
  );
}

/** City and region, the name, rating, the two facts that matter first, the one-line promise and the tags. The place's name comes from the card. */
export function TripHeader({ trip, city, cities, onCity, onReviews }: { trip: CatalogueTrip; city: OriginCity; /** Where this trip still has seats from. */ cities: OriginCity[]; onCity: (c: OriginCity) => void; onReviews: () => void }) {
  const { data } = useCatalogue();
  const rating = useRating(trip.slug);
  const dest = data?.destinations.find((d) => d.slug === trip.destination);
  const nameOf = (c: OriginCity) => data?.origins.find((o) => o.slug === c)?.name ?? capitalise(c);
  const tags = [`${trip.pace} pace`, trip.groupSize, ...trip.bestFor.split(",").map((t) => capitalise(t.trim()))].filter(Boolean);
  // One city is a fact. More than one is a choice, made where the fact stands.
  const choice = !isOwnWay(trip) && cities.length > 1;
  const chooseCity = () => {
    askStore.set({ title: "Leaving from", value: city, options: cities.map((c) => ({ value: c, label: nameOf(c) })), pick: (c) => onCity(c as OriginCity) });
    router.push("/choose");
  };

  return (
    <View style={styles.header}>
      <View style={styles.where}>
        {dest ? (
          <Arrive rise={0}>
            <Txt as="kicker" style={look.meta}>
              {dest.city}, {dest.region}
            </Txt>
          </Arrive>
        ) : null}
        <TripName name={trip.name} />
      </View>
      <Arrive style={[styles.under, rating ? styles.close : null]}>
        {rating ? (
          <Press onPress={onReviews} accessibilityHint="Goes to the reviews" style={styles.rating} accessibilityLabel={`Rated ${rating.average.toFixed(1)} out of 5 by ${rating.count} ${rating.count === 1 ? "guest" : "guests"}`}>
            <Stars rating={rating.average} size={17} />
            <Txt style={[look.smallBold, look.tabular]}>{rating.average.toFixed(1)}</Txt>
            <View style={[look.underlined, styles.reviews]}>
              <Txt style={look.small}>
                {rating.count} {rating.count === 1 ? "review" : "reviews"}
              </Txt>
            </View>
          </Press>
        ) : null}

      <View style={styles.facts}>
        <View style={styles.fact} accessible>
          <Txt as="kicker" style={look.meta}>
            Duration
          </Txt>
          <Txt as="heading" numberOfLines={1} style={look.fact}>
            {trip.days} days · {trip.nights} nights
          </Txt>
        </View>
        <Press disabled={!choice} onPress={chooseCity} give={0.98} accessibilityRole={choice ? "button" : "text"} accessibilityLabel={`Starts from ${isOwnWay(trip) ? "your own way" : nameOf(city)}${choice ? ". Change the city" : ""}`} style={[styles.fact, styles.factNext]}>
          <Txt as="kicker" style={look.meta}>
            Starts from
          </Txt>
          <View style={styles.city}>
            <Txt as="heading" numberOfLines={1} style={look.fact}>
              {isOwnWay(trip) ? "Your own way" : nameOf(city)}
            </Txt>
            {choice ? <Icon name="chevronDown" size={14} color={color.inkMuted} /> : null}
          </View>
        </Press>
      </View>

      <Txt textBreakStrategy="balanced" lineBreakStrategyIOS="push-out" style={look.lead}>{trip.subline}</Txt>

      <View style={styles.tags}>
        {tags.map((tag) => (
          <View key={tag} style={styles.tag}>
            <Txt style={look.pill}>{tag}</Txt>
          </View>
        ))}
      </View>
      </Arrive>
    </View>
  );
}

/**
 * "Varanasi: River and Ritual". The place travels here from the card and lands exactly on its own word:
 * the whole name is set as one text, so it breaks where it should, with that word left clear in it.
 */
function TripName({ name }: { name: string }) {
  const { place } = splitName(name);
  const whole = name.startsWith(place);
  const { hero } = useFrame();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={name}>
      <Arrive rise={0} after={0.7}>
        <Txt as="display" style={look.name}>
          {whole ? <Txt as="display" style={[look.name, styles.clear]}>{place}</Txt> : null}
          {whole ? name.slice(place.length) : name}
        </Txt>
      </Arrive>
      {whole ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <ToText as="display" face={look.name} ink={color.ink} edge={hero}>
            {place}
          </ToText>
        </View>
      ) : null}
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
      <View>
        <Txt style={look.read}>{lead}</Txt>
        <Slide open={all} style={styles.rest}>
          {more.map((p) => (
            <Txt key={p} style={look.read}>
              {p}
            </Txt>
          ))}
          {trip.curatorNote ? (
            <View style={styles.quote}>
              <Txt as="heading" style={styles.said}>
                “{trip.curatorNote}”
              </Txt>
              <Txt as="kicker" style={look.meta}>
                Curator’s note
              </Txt>
            </View>
          ) : null}
        </Slide>
      </View>
      {hidden ? <Underlined label={all ? "Read less" : "Read more"} expanded={all} onPress={() => setAll(!all)} /> : null}
    </Section>
  );
}

/** Three moments, as cards that slide sideways like the site's on a phone. */
export function Highlights({ trip }: { trip: CatalogueTrip }) {
  const { width } = useWindowDimensions();
  const best = trip.experiences.slice(0, 3);
  if (best.length === 0) return null;
  const card = Math.round((width - SIDE * 2) * 0.72);
  return (
    <Section title="Highlights">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={card + 12} decelerationRate="fast" style={styles.bleed} contentContainerStyle={styles.rail}>
        {best.map((e) => (
          <View key={e.name} style={[styles.card, { width: card }]} accessible>
            <Txt style={[look.noteBold, look.tabular, styles.muted]}>{e.when}</Txt>
            <Txt style={[look.textBold, styles.tight]}>{e.name}</Txt>
            <Txt style={look.smallSoft}>{e.line}</Txt>
          </View>
        ))}
      </ScrollView>
    </Section>
  );
}

/** Stay, meals, what's in and what isn't, folded like the site's, each with its count. */
export function WhatsIncluded({ trip }: { trip: CatalogueTrip }) {
  const [open, setOpen] = useState(false);
  const groups: { title: string; items: string[]; text?: string; muted?: boolean }[] = [
    {
      title: "Stay",
      items: [trip.stay.type, trip.stay.name, trip.stay.room, `Check-in ${trip.stay.checkIn.replace(" · ", ", ")}`, `Check-out ${trip.stay.checkOut.replace(" · ", ", ")}`].filter(Boolean),
    },
    { title: "Meals", items: trip.food.detail, text: [`${trip.food.summary}.`, ...trip.food.detail].join(" ") },
    { title: "Included", items: trip.included },
    { title: "Not included", items: trip.excluded, muted: true },
  ];
  const note = `${trip.included.length} inclusions · stay · meals`;
  return (
    <View style={styles.outer}>
      <View style={styles.included}>
        <Press onPress={() => setOpen(!open)} give={0.99} accessibilityState={{ expanded: open }} accessibilityLabel={`What’s included. ${note}`} style={styles.summary}>
          <View style={styles.summaryWords}>
            <Txt as="title" accessibilityRole="header" style={look.title}>
              What’s included
            </Txt>
            <Txt style={look.small}>{note}</Txt>
          </View>
          <View style={styles.ring}>
            <Turn open={open}>
              <Icon name="chevronDown" size={16} />
            </Turn>
          </View>
        </Press>
        <Slide open={open} style={styles.groups}>
          {groups.map((g) => (
            <View key={g.title} style={styles.group} accessible>
              <View style={[styles.count, !g.muted && styles.countOn]}>
                <Txt style={[look.smallBold, look.tabular, g.muted && styles.muted]}>{g.items.length}</Txt>
              </View>
              <View style={styles.fill}>
                <Txt style={[look.textBold, styles.tight]}>{g.title}</Txt>
                <Txt style={[look.small, styles.airy]}>{g.text || g.items.join(" · ")}</Txt>
              </View>
            </View>
          ))}
        </Slide>
      </View>
    </View>
  );
}

function Question({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.question}>
      <Press onPress={() => setOpen(!open)} give={0.99} accessibilityState={{ expanded: open }} accessibilityLabel={q} style={styles.ask}>
        <Txt style={[look.question, styles.grow]}>{q}</Txt>
        <Turn open={open}>
          <Icon name="chevronDown" size={18} color={paper.mark} />
        </Turn>
      </Press>
      <Slide open={open} style={styles.answer}>
        <Txt style={look.text}>{a}</Txt>
      </Slide>
    </View>
  );
}

export function Questions({ trip }: { trip: CatalogueTrip }) {
  return (
    <Section title="Questions about this trip">
      <View style={styles.questions}>
        {trip.faqs.map((f) => (
          <Question key={f.q} {...f} />
        ))}
      </View>
      <View style={styles.terms}>
        <Txt style={look.small}>Cancellation terms are in plain words on our</Txt>
        <View style={styles.policy}>
          <Press onPress={() => void openPage("policies/cancellation")} hitSlop={14} accessibilityRole="link" style={look.underlined}>
            <Txt style={[look.small, styles.ink]}>cancellation policy</Txt>
          </Press>
          <Txt style={look.small}>.</Txt>
        </View>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: SIDE, paddingTop: BETWEEN, gap: UNDER },
  // Over the photo, so the place can come off it.
  header: { zIndex: 2, paddingHorizontal: SIDE, paddingTop: 6, gap: 20 },
  where: { gap: 8 },
  under: { gap: 20 },
  /** The rating belongs to the name. */
  close: { marginTop: -12 },
  clear: { color: "transparent" },
  rating: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, alignSelf: "flex-start" },
  reviews: { alignSelf: "center", borderBottomColor: color.inkMuted },
  facts: { flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.paperLine },
  fact: { flex: 1, minWidth: 0, paddingVertical: 16, paddingRight: 16, gap: 6 },
  factNext: { borderLeftWidth: 1, borderLeftColor: color.paperLine, paddingLeft: 16, paddingRight: 0 },
  city: { flexDirection: "row", alignItems: "center", gap: 6 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tag: { borderWidth: 1, borderColor: color.paperLine, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 6 },
  rest: { paddingTop: UNDER, gap: UNDER },
  quote: { borderLeftWidth: 2, borderLeftColor: color.action, paddingLeft: 20, gap: 8 },
  said: { ...look.lead, fontSize: 21.6, lineHeight: 29.7, color: color.ink },
  bleed: { marginHorizontal: -SIDE },
  rail: { paddingHorizontal: SIDE, gap: 12 },
  card: { borderWidth: 1, borderColor: color.paperLine, borderRadius: 24, backgroundColor: paper.card, padding: 20, gap: 6 },
  muted: { color: color.inkMuted },
  ink: { color: color.ink },
  tight: { lineHeight: 24 },
  airy: { lineHeight: 22.75 },
  outer: { paddingHorizontal: SIDE, paddingTop: BETWEEN },
  included: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.paperLine },
  summary: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 16 },
  summaryWords: { flex: 1, gap: 4 },
  ring: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.paperLine, alignItems: "center", justifyContent: "center" },
  groups: { paddingBottom: 24 },
  group: { flexDirection: "row", gap: 14, paddingVertical: 16, borderTopWidth: 1, borderTopColor: color.paperLine },
  count: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: color.paperLine, alignItems: "center", justifyContent: "center" },
  countOn: { backgroundColor: paper.deep },
  fill: { flex: 1, gap: 4 },
  grow: { flex: 1 },
  questions: { borderTopWidth: 1, borderTopColor: color.paperLine },
  question: { borderBottomWidth: 1, borderBottomColor: color.paperLine },
  ask: { flexDirection: "row", alignItems: "center", gap: 24, minHeight: 56, paddingVertical: 16 },
  answer: { paddingBottom: 20 },
  terms: { flexDirection: "row", flexWrap: "wrap", columnGap: 4 },
  policy: { flexDirection: "row" },
});
