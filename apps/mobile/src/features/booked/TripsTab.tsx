import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dateSpan } from "@/lib/leave";
import { explain } from "~/lib/api";
import { useCatalogue } from "~/lib/catalogue";
import { usePull } from "~/lib/pull";
import { useGuest } from "~/lib/session";
import { splitName } from "~/lib/trips";
import { From, FromText, lift } from "~/morph/source";
import { useFrame } from "~/theme/frame";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";
import { useBarRoom } from "../bar/room";
import { withGuest } from "../signin/ask";
import { THUMB } from "../TripRow";
import { TripPhoto } from "../TripPhoto";
import { grouped, placeOf, useBookings, useDocs, viewOf, whenWords, type Booking } from "./bookings";

export default function TripsTab() {
  const { top } = useSafeAreaInsets();
  const room = useBarRoom();
  const guest = useGuest();
  const bookings = useBookings();
  const { data } = useCatalogue();
  const { pulling, refresh } = usePull(() => bookings.refetch({ throwOnError: true }));
  const all = (bookings.data ?? []).map((booking) => ({ booking, view: viewOf(booking, data?.trips, null), start: placeOf(booking, data?.trips).departure?.start ?? "" }));
  const groups = grouped(all);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={{ paddingTop: top + space.l, paddingBottom: room }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          enabled={Boolean(guest)}
          colors={[color.action]}
          progressViewOffset={top}
          onRefresh={refresh}
        />
      }
    >
      <StatusBar style="dark" />
      <Txt as="display" accessibilityRole="header" style={styles.title}>
        Trips
      </Txt>
      {guest === null ? (
        <Notice title="Your booked trips live here." text="The plan, your documents and your invoice, also with no signal.">
          <Button label="Sign in" onPress={() => withGuest("trips")} />
        </Notice>
      ) : bookings.data ? (
        all.length === 0 ? (
          <Notice title="Nothing booked yet." text="Once you book, everything for the trip is here.">
            <Button label="Find a trip" onPress={() => router.navigate("/")} />
          </Notice>
        ) : (
          <>
            {groups.map((g, i) => (
              <Animated.View key={g.title} layout={LinearTransition.duration(260)}>
                {/* Only what's ahead needs no heading: that is what the page is for. */}
                {groups.length > 1 || g.title !== "Upcoming" ? (
                  <Txt as="heading" accessibilityRole="header" style={[styles.group, i > 0 && styles.next]}>
                    {g.title}
                  </Txt>
                ) : null}
                {g.list.map(({ booking }) => (
                  <BookedRow key={booking.bookingNumber} booking={booking} />
                ))}
              </Animated.View>
            ))}
          </>
        )
      ) : bookings.isError ? (
        <Trouble title="We couldn’t load your trips." text={`${explain(bookings.error)} Your bookings are safe.`} onRetry={() => void bookings.refetch()} busy={bookings.isFetching} />
      ) : (
        <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading your trips">
          {[0, 1].map((n) => (
            <Ghost key={n} style={{ height: 104, borderRadius: radius.photo }} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

let last = 0;

function BookedRow({ booking }: { booking: Booking }) {
  const { ratio } = useFrame();
  const { data } = useCatalogue();
  const docs = useDocs(booking);
  const { trip, departure } = placeOf(booking, data?.trips);
  const view = viewOf(booking, data?.trips, docs.data);
  const place = splitName(trip?.name ?? booking.package?.name.split(" · ")[0] ?? "Your trip").place;
  const dates = departure ? dateSpan(departure.start, departure.end) : "";
  const when = whenWords(view, place);
  const source = `booked:${booking.bookingNumber}`;
  const photo = trip?.photos[0];
  const needs = view.stage === "act" ? view.title : view.stage === "pay" ? "Your seats are held" : null;
  const open = () => {
    if (Date.now() - last < 500) return;
    last = Date.now();
    lift(source);
    router.push({ pathname: "/booked/[number]", params: { number: booking.bookingNumber } });
  };
  return (
    <Press onPress={open} give={0.985} accessibilityLabel={`${place}, ${dates}. ${when}. ${needs ?? ""}`} style={styles.row}>
      <View style={view.stage === "closed" && styles.off}>
        {photo && trip ? (
          <From source={source} part="photo" look={{ radius: radius.photo }} style={[styles.thumb, { width: THUMB, height: THUMB / ratio }]}>
            <TripPhoto photo={photo} tone={trip.tone} />
          </From>
        ) : (
          <View style={[styles.thumb, { width: THUMB, height: THUMB / ratio, backgroundColor: color.sunk }]} />
        )}
      </View>
      <View style={styles.words}>
        <FromText source={source} part="place" as="row" ink={color.ink}>
          {place}
        </FromText>
        <FromText source={source} part="dates" as="small" ink={color.inkMuted}>
          {dates}
        </FromText>
        <FromText source={source} part="leave" as="small" ink={color.inkMuted}>
          {when}
        </FromText>
        {needs ? (
          <Txt as="smallStrong" tone="action" numberOfLines={2} style={styles.needs}>
            {needs}
          </Txt>
        ) : null}
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.surface },
  title: { paddingHorizontal: space.gutter, marginBottom: space.m },
  group: { paddingHorizontal: space.gutter, paddingBottom: space.xs },
  next: { paddingTop: space.xl },
  wait: { paddingHorizontal: space.gutter, gap: space.l },
  row: { flexDirection: "row", alignItems: "center", gap: space.l, paddingHorizontal: space.gutter, paddingVertical: 10 },
  thumb: { borderRadius: radius.photo, overflow: "hidden" },
  // Cancelled, among trips that are still on.
  off: { opacity: 0.45 },
  words: { flex: 1, gap: 1 },
  needs: { marginTop: space.xs },
});
