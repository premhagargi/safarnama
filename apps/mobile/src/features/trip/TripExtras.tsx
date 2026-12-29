import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useCatalogue, useLive } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { flat, useRating, useReviews, type Review } from "~/lib/reviews";
import { monthName, relatedTo, type CatalogueTrip } from "~/lib/trips";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Star, Stars } from "~/ui/Stars";
import { Ghost } from "~/ui/States";
import { Txt } from "~/ui/Txt";
import { TripRow } from "../TripRow";

/** Nothing at all until a guest who travelled has said something. */
export function Reviews({ slug }: { slug: string }) {
  const rating = useRating(slug);
  const [all, setAll] = useState(false);
  const reviews = useReviews(slug, Boolean(rating));
  if (!rating) return null;
  const list = flat(reviews.data?.pages ?? []);
  const shown = all ? list : list.slice(0, 2);
  const more = () => (all ? void reviews.fetchNextPage() : setAll(true));
  return (
    <View style={styles.wrap}>
      <Txt as="title" accessibilityRole="header">
        From our guests
      </Txt>
      <View style={styles.score} accessible accessibilityLabel={`${rating.average.toFixed(1)} out of 5, from ${rating.count} ${rating.count === 1 ? "guest" : "guests"}`}>
        <Star size={22} />
        <Txt as="title">{rating.average.toFixed(1)}</Txt>
        <Txt tone="muted">
          from {rating.count} {rating.count === 1 ? "guest" : "guests"} who travelled
        </Txt>
      </View>
      {reviews.isPending ? <Ghost style={{ height: 96, borderRadius: radius.field }} /> : shown.map((r) => <Said key={r.id} review={r} />)}
      {(all ? reviews.hasNextPage : list.length > 2) ? (
        <Press onPress={more} disabled={reviews.isFetchingNextPage} style={styles.more}>
          <Txt as="strong">{reviews.isFetchingNextPage ? "Loading more" : "Read more reviews"}</Txt>
        </Press>
      ) : null}
    </View>
  );
}

function Said({ review: r }: { review: Review }) {
  return (
    <View style={styles.said}>
      <Stars rating={r.rating} />
      <Txt tone="soft">{r.body}</Txt>
      <Txt as="small" tone="muted">
        {r.name}
        {r.travelled ? `, ${monthName(r.travelled)} ${r.travelled.slice(0, 4)}` : ""}
      </Txt>
      {r.reply ? (
        <View style={styles.reply}>
          <Txt as="smallStrong">One X Destiny</Txt>
          <Txt as="small" tone="soft">
            {r.reply}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Other trips to look at next, each opening out of its own row. */
export function Also({ trip }: { trip: CatalogueTrip }) {
  const { data } = useCatalogue();
  const live = useLive();
  const city = useCity();
  const also = data ? relatedTo(trip, data.trips, city, live).slice(0, 3) : [];
  if (also.length === 0) return null;
  return (
    <View style={styles.also}>
      <Txt as="title" accessibilityRole="header" style={styles.pad}>
        Also worth keeping.
      </Txt>
      {also.map((o) => (
        <TripRow key={o.trip.slug} offer={o} list={`also-${trip.slug}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, paddingTop: space.xl, gap: space.l },
  score: { flexDirection: "row", alignItems: "center", gap: space.s },
  said: { gap: space.xs, paddingBottom: space.l, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  reply: { marginTop: space.s, padding: space.m, borderRadius: radius.field, backgroundColor: color.sunk, gap: 2 },
  more: { minHeight: TAP, justifyContent: "center", alignSelf: "flex-start" },
  also: { paddingTop: 30, gap: space.s },
  pad: { paddingHorizontal: space.gutter },
});
