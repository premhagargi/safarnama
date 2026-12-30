import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { rupees } from "~/lib/money";
import { useRating } from "~/lib/reviews";
import { isOwnWay, openCities, type Live, type NextOffer, type OriginCity } from "~/lib/trips";
import { From, FromText, OnPhoto } from "~/morph/source";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Star } from "~/ui/Stars";
import { Txt } from "~/ui/Txt";
import { offerWords } from "./OfferWords";
import { openTrip } from "./openTrip";
import { SaveButton } from "./SaveButton";
import { TripPhoto } from "./TripPhoto";
import { Frame } from "./site/kit";

const NAMES: Record<OriginCity, string> = { delhi: "Delhi", mumbai: "Mumbai", bengaluru: "Bengaluru", hyderabad: "Hyderabad", kolkata: "Kolkata" };

/** "From Mumbai, Hyderabad", or that you make your own way. */
export function fromLine(offer: NextOffer, live: Live): string {
  if (isOwnWay(offer.trip)) return "Make your own way";
  return `From ${openCities(offer.trip, offer.city, live)
    .map((c) => NAMES[c])
    .join(", ")}`;
}

/**
 * The site's trip card. Its photo is the trip page's own photo at a smaller
 * size, so a tap grows this very card into the page.
 */
export const TripCard = memo(function TripCard({ offer, live, list, width }: { offer: NextOffer; live: Live; list: string; width: number }) {
  const { ratio } = useFrame();
  const { trip } = offer;
  const words = offerWords(trip, offer);
  const rating = useRating(trip.slug);
  const source = `${list}:${trip.slug}`;
  const photo = trip.photos[0];
  const inside = width - 14;
  const from = fromLine(offer, live);
  if (!photo) return null;
  return (
    <Frame style={{ width }}>
      <Press
        onPress={() => openTrip(trip.slug, source, offer.departure.id, offer.city)}
        give={0.985}
        accessibilityLabel={`${words.place}${words.tagline ? `, ${words.tagline}` : ""}. ${words.dates}, ${trip.days} days. ${from}. ${rupees(offer.price)} per person${rating ? `. Rated ${rating.average.toFixed(1)} by ${rating.count}` : ""}`}
      >
        <View style={{ width: inside, height: inside / ratio }}>
          <From source={source} part="photo" look={{ radius: 20, soft: true }} style={[StyleSheet.absoluteFill, styles.photo]}>
            <TripPhoto photo={photo} tone={trip.tone} width={inside} soft />
          </From>
          <OnPhoto source={source} style={styles.badge}>
            <Txt as="tab" tone="cream">
              {trip.type === "tour" ? "Small group tour" : "Stay-led vacation"}
            </Txt>
          </OnPhoto>
          <OnPhoto source={source} style={styles.over} pointerEvents="none">
            <View style={styles.when}>
              <Txt as="small" tone="cream" numberOfLines={1}>
                {words.dates}
              </Txt>
              <Txt as="small" tone="cream">
                {`· ${trip.days} days`}
              </Txt>
            </View>
            <FromText source={source} part="place" as="title" ink={color.cream}>
              {words.place}
            </FromText>
            {words.tagline ? (
              <Txt as="label" tone="creamDim" numberOfLines={1}>
                {words.tagline}
              </Txt>
            ) : null}
          </OnPhoto>
        </View>
        <View style={styles.body}>
          <View style={styles.line}>
            <Icon name={isOwnWay(trip) ? "route" : "plane"} size={17} color={color.inkMuted} />
            <Txt as="small" tone="soft" numberOfLines={1} style={styles.fill}>
              {from}
            </Txt>
            {rating ? (
              <View style={styles.rating}>
                <Star size={14} />
                <Txt as="smallStrong">{rating.average.toFixed(1)}</Txt>
                <Txt as="small" tone="muted">{`(${rating.count})`}</Txt>
              </View>
            ) : null}
          </View>
          <View style={styles.foot}>
            <View>
              <Txt as="heading" numberOfLines={1}>
                {rupees(offer.price)}
              </Txt>
              <Txt as="small" tone="muted">
                per person
              </Txt>
            </View>
            <View style={styles.go}>
              <Txt as="smallStrong">Explore</Txt>
              <Icon name="arrowRight" size={15} />
            </View>
          </View>
        </View>
      </Press>
      <OnPhoto source={source} style={styles.save}>
        <SaveButton slug={trip.slug} place={words.place} on="photo" />
      </OnPhoto>
    </Frame>
  );
});

const styles = StyleSheet.create({
  photo: { borderRadius: 20, overflow: "hidden" },
  badge: { position: "absolute", top: space.m, left: space.m, height: 28, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: color.onPhoto, justifyContent: "center" },
  over: { position: "absolute", left: space.l, right: space.l, bottom: space.m },
  when: { flexDirection: "row", gap: 5 },
  body: { paddingHorizontal: space.m, paddingTop: space.m, paddingBottom: space.s, gap: space.m },
  line: { flexDirection: "row", alignItems: "center", gap: space.s },
  fill: { flex: 1 },
  rating: { flexDirection: "row", alignItems: "center", gap: 4 },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: color.paperLine, paddingTop: space.m },
  go: { flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: space.l, borderRadius: 13, borderWidth: 1, borderColor: color.paperLine, backgroundColor: color.paper },
  save: { position: "absolute", top: 12, right: 12 },
});
