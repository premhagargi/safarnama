import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { STORIES } from "@/data/stories";
import type { Destination } from "@/data/types";
import { EnquiryForm } from "~/features/ask/EnquiryForm";
import { PLACE_SHAPE } from "~/features/places/PlaceCard";
import { Frame, Panel, Section, LinkArrow } from "~/features/site/kit";
import { Unfold } from "~/features/site/Unfold";
import { StoryCard } from "~/features/stories/StoryCard";
import { fromLine, TripCard } from "~/features/TripCard";
import { TripPhoto } from "~/features/TripPhoto";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { isOwnWay, splitName, upcoming } from "~/lib/trips";
import { Arrive, MorphScreen, ToText } from "~/morph/target";
import { color, face, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Ghost, Notice } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function PlaceScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const place = DESTINATIONS.find((d) => d.slug === slug);
  return <MorphScreen>{place ? <PlacePage place={place} /> : <Missing />}</MorphScreen>;
}

function Missing() {
  return (
    <Notice title="We don’t go there." text="These are the places we do." style={styles.missing}>
      <Button label="See every place" onPress={() => router.replace("/places")} />
    </Notice>
  );
}

function PlacePage({ place }: { place: Destination }) {
  const { width } = useWindowDimensions();
  const catalogue = useCatalogue();
  const live = useLive();
  const city = useCity();
  const all = catalogue.data?.trips ?? [];
  const trips = all.filter((t) => t.destination === place.slug);
  const open = upcoming(trips, city, live);
  const [first, ...more] = place.overview;
  const stories = STORIES.filter((s) => s.destination === place.slug);
  const served = DESTINATIONS.filter((d) => all.some((t) => t.destination === d.slug)).sort((a, b) => a.number.localeCompare(b.number));
  const next = served[(served.findIndex((d) => d.slug === place.slug) + 1) % Math.max(served.length, 1)];
  const nextTrip = all.find((t) => t.destination === next?.slug);
  const lead = open[0];
  const tour = open.find((o) => !isOwnWay(o.trip));
  const facts: [string, string][] = [
    ["Region", place.region],
    ["Coordinates", place.coordinates],
    ["Journeys", trips.map((t) => `${splitName(t.name).tagline || t.name}, ${t.days} days`).join("\n")],
    ...(tour ? ([["Tours leave", fromLine(tour, live)]] as [string, string][]) : []),
  ];
  const photos = trips.flatMap((t) => t.photos.slice(1).map((photo) => ({ photo, tone: t.tone, slug: t.slug })));
  const wide = Math.min(width - space.gutter * 2, 420);

  return (
    <Unfold
      trip={trips[0]}
      shape={PLACE_SHAPE}
      title={place.city}
      over={
        <>
          <Arrive rise={0} after={0.7}>
            <Txt as="label" tone="creamDim">
              Destination {place.number}
            </Txt>
          </Arrive>
          <ToText part="place" as="place" ink={color.cream} accessibilityRole="header">
            {place.city}
          </ToText>
        </>
      }
    >
      <Section first>
        <Txt style={styles.lead}>{place.headline}</Txt>
        <View style={styles.words}>
          <Txt as="heading" style={styles.first}>
            {first}
          </Txt>
          {more.map((p) => (
            <Txt key={p} tone="muted">
              {p}
            </Txt>
          ))}
        </View>
        <View style={styles.facts}>
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <View key={k} style={styles.fact} accessible>
                <Txt as="small" tone="muted" style={styles.factName}>
                  {k}
                </Txt>
                <Txt as="label" style={styles.fill}>
                  {v}
                </Txt>
              </View>
            ))}
        </View>
      </Section>

      {photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {photos.map(({ photo, tone, slug }, i) => (
            <Press key={photo.src} give={0.985} onPress={() => router.push({ pathname: "/gallery/[slug]", params: { slug, at: String(trips.find((t) => t.slug === slug)?.photos.indexOf(photo) ?? 0) } })} accessibilityLabel={`Photo: ${photo.alt}`}>
              <Frame>
                <View style={[styles.shot, { width: i % 2 ? 196 : 264 }]}>
                  <TripPhoto photo={photo} tone={tone} width={264} />
                </View>
              </Frame>
            </Press>
          ))}
        </ScrollView>
      ) : null}

      <Section kicker={`${place.city} · ${trips.length} ${trips.length === 1 ? "trip" : "trips"}`} lead="Ways to" rest="go." quiet>
        {open.length > 0 ? (
          open.map((o) => <TripCard key={o.trip.slug} offer={o} live={live} list={`place-${place.slug}`} width={wide} />)
        ) : catalogue.data ? (
          <Txt tone="muted">No dates are open right now. Ask us below and we’ll tell you when the next ones are.</Txt>
        ) : (
          <Ghost style={{ height: 380, borderRadius: 26 }} />
        )}
      </Section>

      {stories.length > 0 ? (
        <Section kicker="Stories" lead="Read before" rest="you go." quiet>
          {stories.map((s) => (
            <StoryCard key={s.slug} story={s} list={`place-${place.slug}`} />
          ))}
          <LinkArrow tone="ink" label="All stories" onPress={() => router.push("/stories")} />
        </Section>
      ) : null}

      <Section deep kicker={`Interested in ${place.city}?`} lead="Ask us" rest="anything." intro="Dates, pace, who it suits, what to pack. Someone who knows the place will write back, usually within a day.">
        <Panel>
          <EnquiryForm from={`place-${place.slug}`} interest={place.slug} trip={lead && trips.length === 1 ? lead.trip.slug : ""} />
        </Panel>
      </Section>

      {next && next.slug !== place.slug ? (
        <Press give={0.99} onPress={() => router.replace({ pathname: "/place/[slug]", params: { slug: next.slug } })} accessibilityLabel={`Next: Destination ${next.number}, ${next.city}`} style={[styles.next, { backgroundColor: nextTrip?.tone ?? next.accent }]}>
          {nextTrip?.photos[0] ? <TripPhoto photo={nextTrip.photos[0]} tone={nextTrip.tone} width={width} soft /> : null}
          <View style={styles.nextWords}>
            <Txt as="label" tone="creamDim">
              Next, destination {next.number}
            </Txt>
            <View style={styles.nextName}>
              <Txt as="display" tone="cream" style={styles.fill}>
                {next.city}
              </Txt>
              <Icon name="arrowRight" size={28} color={color.cream} />
            </View>
          </View>
        </Press>
      ) : null}
    </Unfold>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  missing: { marginTop: 120 },
  lead: { fontFamily: face.light, fontSize: 28, lineHeight: 34, letterSpacing: -0.5, color: color.ink },
  words: { gap: space.l },
  first: { fontFamily: face.regular, lineHeight: 29 },
  facts: { borderTopWidth: 1, borderTopColor: color.ink },
  fact: { flexDirection: "row", gap: space.l, paddingVertical: space.m, borderBottomWidth: 1, borderBottomColor: color.paperLine },
  factName: { width: 104 },
  photos: { paddingHorizontal: space.gutter, gap: space.m, paddingBottom: 52 },
  shot: { height: 240, borderRadius: 20, overflow: "hidden" },
  next: { height: 230, marginHorizontal: space.gutter, borderRadius: 26, overflow: "hidden", marginTop: space.xl },
  nextWords: { position: "absolute", left: space.gutter, right: space.gutter, bottom: space.gutter },
  nextName: { flexDirection: "row", alignItems: "center", gap: space.m },
});
