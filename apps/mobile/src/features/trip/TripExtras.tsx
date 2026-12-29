import { router } from "expo-router";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { REVIEWS_PAGE, flat, useRating, useReviews, type Review } from "~/lib/reviews";
import { monthName, relatedTo, type CatalogueTrip } from "~/lib/trips";
import { color, face, radius } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Stars } from "~/ui/Stars";
import { Ghost } from "~/ui/States";
import { Txt } from "~/ui/Txt";
import { TripCard } from "../TripCard";
import { BETWEEN, look, paper } from "./look";
import { Section } from "./TripDetails";

const count = (n: number) => `${n} ${n === 1 ? "review" : "reviews"}`;

/** Nothing at all until a guest who travelled has said something. */
export function Reviews({ slug }: { slug: string }) {
  const rating = useRating(slug);
  const reviews = useReviews(slug, Boolean(rating));
  if (!rating) return null;
  const list = flat(reviews.data?.pages ?? []);
  // The spread is counted from the reviews themselves, so it only shows when the first page holds them all.
  const whole = rating.count <= REVIEWS_PAGE;
  return (
    <Section title="From our guests">
      <View style={styles.wrap}>
        <View style={styles.top}>
          <View style={styles.score} accessible accessibilityLabel={`${rating.average.toFixed(1)} out of 5, from ${count(rating.count)}`}>
            <Txt as="place" style={styles.average}>
              {rating.average.toFixed(1)}
            </Txt>
            <Stars rating={rating.average} size={20} />
            <Txt style={look.small}>{count(rating.count)}</Txt>
          </View>
          {whole && reviews.isPending ? <Ghost style={styles.spreadGhost} /> : whole && list.length > 0 ? <Spread reviews={list} /> : null}
        </View>
        {reviews.isPending ? (
          <Ghost style={styles.saidGhost} />
        ) : (
          list.map((r) => <Said key={r.id} review={r} />)
        )}
        <View style={styles.foot}>
          {reviews.isError || reviews.hasNextPage ? (
            <Press onPress={() => void (reviews.isError && list.length === 0 ? reviews.refetch() : reviews.fetchNextPage())} disabled={reviews.isFetching} accessibilityState={{ busy: reviews.isFetching }} style={styles.more}>
              <Txt style={look.pill}>{reviews.isFetching ? "Loading" : reviews.isError ? "Try again" : "Show more reviews"}</Txt>
            </Press>
          ) : null}
          {reviews.isError && !reviews.isFetching ? <Txt style={[look.small, styles.wrong]}>We couldn’t load {list.length ? "more" : "the"} reviews. Check your connection.</Txt> : null}
          <Txt style={look.small}>Every review is from a guest who booked this trip with us and travelled. We publish low ratings as well as high ones.</Txt>
        </View>
      </View>
    </Section>
  );
}

function Spread({ reviews }: { reviews: Review[] }) {
  return (
    <View style={styles.spread}>
      {[5, 4, 3, 2, 1].map((star) => {
        const n = reviews.filter((r) => r.rating === star).length;
        return (
          <View key={star} style={styles.bar} accessible accessibilityLabel={`${star} ${star === 1 ? "star" : "stars"}: ${n}`}>
            <Txt style={[look.note, styles.stars]}>
              {star} {star === 1 ? "star" : "stars"}
            </Txt>
            <View style={styles.track}>
              <View style={[styles.filled, { width: `${reviews.length ? (n / reviews.length) * 100 : 0}%` }]} />
            </View>
            <Txt style={[look.note, look.tabular, styles.number]}>{n}</Txt>
          </View>
        );
      })}
    </View>
  );
}

function Said({ review: r }: { review: Review }) {
  return (
    <View style={styles.said}>
      <View style={styles.who}>
        <Txt style={look.textBold}>{r.name}</Txt>
        <Stars rating={r.rating} />
        {r.travelled ? (
          <Txt style={look.small}>
            Travelled in {monthName(r.travelled)} {r.travelled.slice(0, 4)}
          </Txt>
        ) : null}
      </View>
      <Txt style={[look.text, styles.soft]}>{r.body}</Txt>
      {r.reply ? (
        <View style={styles.reply}>
          <Txt style={look.smallBold}>One X Destiny replied</Txt>
          <Txt style={look.smallSoft}>{r.reply}</Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Other trips to look at next, as the site's cards, each opening out of its own photo. */
export function Also({ trip }: { trip: CatalogueTrip }) {
  const { width } = useWindowDimensions();
  const { data } = useCatalogue();
  const live = useLive();
  const city = useCity();
  const also = data ? relatedTo(trip, data.trips, city, live).slice(0, 4) : [];
  if (also.length === 0) return null;
  const card = Math.round((width - EDGE * 2) * 0.82);
  const tour = trip.type === "tour";
  return (
    <View style={styles.also}>
      <View style={styles.head}>
        <Txt as="display" accessibilityRole="header" style={look.name}>
          Also
          <Txt as="display" style={[look.name, styles.quiet]}>
            {" "}
            worth keeping.
          </Txt>
        </Txt>
        <Press onPress={() => router.push(tour ? "/tours" : "/vacations")} hitSlop={12} accessibilityRole="link" style={styles.link}>
          <Txt as="kicker" style={styles.linkWords}>
            All {tour ? "tours" : "vacations"}
          </Txt>
          <Icon name="arrowRight" size={16} />
        </Press>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={card + 16} contentContainerStyle={styles.rail}>
        {also.map((o) => (
          <TripCard key={o.trip.slug} offer={o} live={live} list={`also-${trip.slug}`} width={card} />
        ))}
      </ScrollView>
    </View>
  );
}

/** This part sits closer to the edge on the site, so its cards get more of the screen. */
const EDGE = 12;

const styles = StyleSheet.create({
  wrap: { gap: 32 },
  top: { gap: 24 },
  score: { gap: 8 },
  average: { fontFamily: face.bold, fontSize: 56, lineHeight: 60, letterSpacing: -1.4 },
  spread: { gap: 6, maxWidth: 384 },
  spreadGhost: { height: 128, borderRadius: 16, backgroundColor: paper.deep },
  saidGhost: { height: 96, borderRadius: 16, backgroundColor: paper.deep },
  bar: { flexDirection: "row", alignItems: "center", gap: 12 },
  stars: { width: 56, color: color.inkSoft },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: paper.deep, overflow: "hidden" },
  filled: { height: 8, borderRadius: 4, backgroundColor: color.action },
  number: { width: 32, textAlign: "right", color: color.inkSoft },
  said: { gap: 10 },
  who: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 },
  soft: { color: color.inkSoft },
  reply: { marginTop: 4, padding: 16, borderRadius: 16, backgroundColor: paper.deep, gap: 4 },
  foot: { alignItems: "flex-start", gap: 12 },
  more: { minHeight: 44, minWidth: 208, paddingHorizontal: 20, borderRadius: radius.pill, borderWidth: 1, borderColor: color.paperLine, alignItems: "center", justifyContent: "center" },
  wrong: { color: color.action },
  also: { marginTop: BETWEEN, borderTopWidth: 1, borderTopColor: color.paperLine, paddingTop: 64, gap: 40 },
  head: { paddingHorizontal: EDGE, gap: 16, alignItems: "flex-start" },
  quiet: { fontFamily: face.regular },
  link: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: color.ink, paddingBottom: 3 },
  linkWords: { fontFamily: face.semibold, fontSize: 13, lineHeight: 20.8, letterSpacing: 1.3, textTransform: "uppercase" },
  rail: { paddingHorizontal: EDGE, paddingBottom: 18, gap: 16 },
});
